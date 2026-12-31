// Bộ nối OpenRouter (Chat Completions): cổng tới mô hình của nhiều hãng. Chỉ đi qua nơi chạy mô hình cam kết không giữ dữ
// liệu để huấn luyện và hỗ trợ đủ tham số của yêu cầu.
import OpenAI from "openai";
import {
  assertModelPath,
  asRecord,
  callProvider,
  codeFromStatus,
  JSON_TIMEOUT_MS,
  jsonResult,
  parseToolInput,
  providerBaseUrl,
  rawContent,
  strictJsonSchema,
  TURN_TIMEOUT_MS,
  VERIFY_TIMEOUT_MS,
  type ProviderRaw,
} from "./shared.js";
import {
  AiProviderError,
  type AiClient,
  type AiCredentials,
  type AiProviderErrorCode,
  type AiTurnMessage,
  type AiTurnResult,
} from "./types.js";

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;
type Params = OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming;

const ROUTING = { provider: { data_collection: "deny", require_parameters: true } } as const;

export function classifyOpenRouterError(error: unknown): AiProviderErrorCode {
  if (!(error instanceof OpenAI.APIError)) return "AI_UNAVAILABLE";
  const body = asRecord(error.error);
  const metadata = asRecord(body.metadata);
  // Lỗi giữa luồng tới sau HTTP 200: mã nằm trong thân.
  const status = error.status ?? (typeof body.code === "number" ? body.code : undefined);
  switch (metadata.error_type) {
    case "refusal":
    case "content_policy_violation":
      return "AI_REFUSED";
  }
  if (status === 402) return metadata.limit_source === "openrouter_in_flight_budget" ? "AI_RATE_LIMITED" : "AI_KEY_NO_CREDIT";
  if (status === 403) {
    if (metadata.limit_source !== undefined) return "AI_KEY_NO_CREDIT";
    if (metadata.reasons !== undefined || metadata.patterns !== undefined) return "AI_REFUSED";
  }
  if (status === 400 && /not a valid model/i.test(String(body.message))) return "AI_MODEL_NOT_FOUND";
  return codeFromStatus(status);
}

function toMessages(system: string, messages: readonly AiTurnMessage[]): Message[] {
  const out: Message[] = [{ role: "system", content: system }];
  for (const message of messages) {
    if (message.role === "user") out.push({ role: "user", content: message.text });
    else if (message.role === "tool") {
      for (const r of message.results) {
        out.push({ role: "tool", tool_call_id: r.callId, content: r.isError ? JSON.stringify({ error: r.content }) : r.content });
      }
    } else {
      const raw = rawContent<Message>("openrouter", message.raw);
      if (raw) out.push(raw);
      else if (message.toolCalls?.length) {
        out.push({
          role: "assistant",
          content: message.text || null,
          tool_calls: message.toolCalls.map((c) => ({
            id: c.id,
            type: "function",
            function: { name: c.name, arguments: JSON.stringify(c.input ?? {}) },
          })),
        });
      } else if (message.text.trim()) out.push({ role: "assistant", content: message.text });
    }
  }
  return out;
}

/** Ghép mảnh suy luận: các mảnh chữ liền nhau là một khối, chữ ký tới ở mảnh cuối; loại khác giữ nguyên thứ tự. */
function appendReasoning(all: Record<string, unknown>[], detail: Record<string, unknown>): void {
  const last = all.at(-1);
  if (last && last.type === "reasoning.text" && detail.type === "reasoning.text" && last.index === detail.index) {
    last.text = `${String(last.text ?? "")}${String(detail.text ?? "")}`;
    last.signature ??= detail.signature;
    return;
  }
  all.push({ ...detail });
}

export function createOpenRouterClient(credentials: AiCredentials, env?: NodeJS.ProcessEnv): AiClient {
  const { model } = credentials;
  const client = new OpenAI({
    apiKey: credentials.apiKey,
    organization: null,
    project: null,
    baseURL: providerBaseUrl("openrouter", env),
    maxRetries: 1,
    logLevel: "off",
  });

  // `effort` không gửi: `require_parameters` sẽ loại mọi nơi chạy mô hình không có suy luận.
  async function read(params: Omit<Params, "model" | "stream">, signal: AbortSignal, onText?: (text: string) => void): Promise<AiTurnResult> {
    const body: Params & typeof ROUTING = { ...params, ...ROUTING, model, stream: true, stream_options: { include_usage: true } };
    const stream = await client.chat.completions.create(body, { signal });
    let text = "";
    let refusal = false;
    let finish: string | null = null;
    const usage = { inputTokens: 0, outputTokens: 0 };
    const calls: { id: string; name: string; arguments: string }[] = [];
    const reasoning: Record<string, unknown>[] = [];
    for await (const chunk of stream) {
      if (chunk.usage) {
        usage.inputTokens = chunk.usage.prompt_tokens;
        usage.outputTokens = chunk.usage.completion_tokens;
      }
      const choice = chunk.choices?.[0];
      if (!choice) continue;
      finish = choice.finish_reason ?? finish;
      const { delta } = choice;
      if (delta?.content) {
        text += delta.content;
        onText?.(delta.content);
      }
      if (delta?.refusal) refusal = true;
      for (const call of delta?.tool_calls ?? []) {
        const slot = (calls[call.index] ??= { id: "", name: "", arguments: "" });
        slot.id ||= call.id ?? "";
        slot.name ||= call.function?.name ?? "";
        slot.arguments += call.function?.arguments ?? "";
      }
      const details = asRecord(delta).reasoning_details;
      if (Array.isArray(details)) for (const d of details) appendReasoning(reasoning, asRecord(d));
    }
    const found = calls.filter(Boolean);
    const message = {
      role: "assistant" as const,
      content: text || null,
      ...(found.length > 0
        ? { tool_calls: found.map((c) => ({ id: c.id, type: "function" as const, function: { name: c.name, arguments: c.arguments } })) }
        : {}),
      ...(reasoning.length > 0 ? { reasoning_details: reasoning } : {}),
    };
    const raw: ProviderRaw<Message> = { provider: "openrouter", content: message };
    const done = (stop: AiTurnResult["stop"], toolCalls: AiTurnResult["toolCalls"] = []) => ({ text, toolCalls, stop, usage, raw });
    if (refusal || finish === "content_filter") return done("refusal");
    if (finish === "length") return done("max_tokens");
    // Không có lý do dừng là luồng đứt giữa chừng.
    if (finish === null || finish === "error") throw new AiProviderError("AI_UNAVAILABLE");
    if (found.length === 0) return done("end");
    return done("tool_use", found.map((c) => ({ id: c.id, name: c.name, input: parseToolInput(c.arguments) })));
  }

  return {
    provider: "openrouter",
    model,

    runTurn: (request) =>
      callProvider({ signal: request.signal, timeoutMs: TURN_TIMEOUT_MS, classify: classifyOpenRouterError }, (signal) =>
        read(
          {
            messages: toMessages(request.system, request.messages),
            max_tokens: request.maxOutputTokens,
            ...(request.tools?.length
              ? {
                  tools: request.tools.map((t) => ({
                    type: "function" as const,
                    function: { name: t.name, description: t.description, parameters: t.inputSchema },
                  })),
                }
              : {}),
          },
          signal,
          request.onText,
        ),
      ),

    completeJson: (request) =>
      callProvider({ timeoutMs: request.timeoutMs ?? JSON_TIMEOUT_MS, classify: classifyOpenRouterError }, async (signal) => {
        const schema = strictJsonSchema(request.schema);
        const { text, stop, usage } = await read(
          {
            messages: toMessages(request.system, [{ role: "user", text: request.prompt }]),
            max_tokens: request.maxOutputTokens,
            response_format: { type: "json_schema", json_schema: { name: request.schemaName, strict: true, schema } },
          },
          signal,
        );
        return jsonResult(text, stop, usage);
      }),

    verify: (caller) =>
      callProvider({ signal: caller, timeoutMs: VERIFY_TIMEOUT_MS, classify: classifyOpenRouterError }, async (signal) => {
        assertModelPath(model);
        // `/key` cần khoá thật; danh sách mô hình là công khai nên không chứng minh được khoá.
        const key = asRecord(asRecord(await client.get("/key", { signal })).data);
        if (typeof key.limit_remaining === "number" && key.limit_remaining <= 0) throw new AiProviderError("AI_KEY_NO_CREDIT");
        const info = asRecord(asRecord(await client.get(`/models/${model}/endpoints`, { signal })).data);
        const endpoints = Array.isArray(info.endpoints) ? info.endpoints.map(asRecord) : [];
        // Trợ lý cần gọi công cụ và nhận định cần JSON theo lược đồ: mô hình thiếu một trong hai thì không dùng được.
        const supports = (name: string) =>
          endpoints.some((e) => Array.isArray(e.supported_parameters) && e.supported_parameters.includes(name));
        if (!supports("tools") || !supports("structured_outputs")) throw new AiProviderError("AI_MODEL_NOT_FOUND");
      }),
  };
}
