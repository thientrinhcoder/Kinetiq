// Bộ nối ChatGPT (Responses API, `store: false`): OpenAI không giữ hội thoại, nên các mục suy luận đã mã hoá được gửi lại.
import OpenAI from "openai";
import {
  assertModelPath,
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
  type AiJsonRequest,
  type AiProviderErrorCode,
  type AiTurnMessage,
  type AiTurnRequest,
  type AiTurnResult,
  type AiUsageTokens,
} from "./types.js";

type InputItem = OpenAI.Responses.ResponseInputItem;
type OutputItem = OpenAI.Responses.ResponseOutputItem;
type Params = OpenAI.Responses.ResponseCreateParamsStreaming;

/** Chỉ các dòng có suy luận mới nhận `reasoning`; dòng khác trả 400. */
const REASONING_MODEL = /^(?:gpt-(?:[5-9]|\d{2,})|o\d)/;

/** Hết tiền và chạm trần chi tiêu đều trả 429 như quá nhịp; chỉ `code` phân biệt được. */
const NO_CREDIT_CODE = /^(?:insufficient_quota|credit_balance_exhausted|.*_(?:spend|usage)_limit_exceeded)$/;
const REFUSED_CODES = new Set(["invalid_prompt", "misalignment_policy_violation", "content_policy_violation"]);

export function classifyOpenAiCode(code: unknown, type: unknown, status: number | undefined): AiProviderErrorCode {
  for (const value of [code, type]) {
    if (typeof value !== "string") continue;
    if (NO_CREDIT_CODE.test(value)) return "AI_KEY_NO_CREDIT";
    if (REFUSED_CODES.has(value)) return "AI_REFUSED";
    if (value === "invalid_api_key") return "AI_KEY_INVALID";
    if (value === "model_not_found") return "AI_MODEL_NOT_FOUND";
    if (value === "rate_limit_exceeded") return "AI_RATE_LIMITED";
  }
  return codeFromStatus(status);
}

export function classifyOpenAiError(error: unknown): AiProviderErrorCode {
  if (!(error instanceof OpenAI.APIError)) return "AI_UNAVAILABLE";
  return classifyOpenAiCode(error.code, error.type, error.status);
}

function toInput(messages: readonly AiTurnMessage[]): InputItem[] {
  return messages.flatMap((message): InputItem[] => {
    if (message.role === "user") return [{ role: "user", content: message.text }];
    if (message.role === "tool") {
      return message.results.map((r) => ({
        type: "function_call_output",
        call_id: r.callId,
        output: r.isError ? JSON.stringify({ error: r.content }) : r.content,
      }));
    }
    const raw = rawContent<InputItem[]>("openai", message.raw);
    if (raw) return raw;
    return [
      ...(message.text.trim() ? [{ role: "assistant" as const, content: message.text }] : []),
      ...(message.toolCalls ?? []).map((c) => ({
        type: "function_call" as const,
        call_id: c.id,
        name: c.name,
        arguments: JSON.stringify(c.input ?? {}),
      })),
    ];
  });
}

function usageOf(response: OpenAI.Responses.Response): AiUsageTokens {
  return { inputTokens: response.usage?.input_tokens ?? 0, outputTokens: response.usage?.output_tokens ?? 0 };
}

export function createOpenAiClient(credentials: AiCredentials, env?: NodeJS.ProcessEnv): AiClient {
  const { model } = credentials;
  const client = new OpenAI({
    apiKey: credentials.apiKey,
    organization: null,
    project: null,
    baseURL: providerBaseUrl("openai", env),
    maxRetries: 1,
    logLevel: "off",
  });
  const reasoning = (effort: AiTurnRequest["effort"] | AiJsonRequest["effort"]) =>
    REASONING_MODEL.test(model)
      ? { include: ["reasoning.encrypted_content" as const], ...(effort ? { reasoning: { effort } } : {}) }
      : {};

  /** Đọc luồng tới sự kiện kết thúc; luồng đứt trước đó là lỗi. */
  async function read(params: Omit<Params, "stream" | "store" | "model">, signal: AbortSignal, onText?: (text: string) => void) {
    const stream = await client.responses.create({ ...params, model, stream: true, store: false }, { signal });
    for await (const event of stream) {
      switch (event.type) {
        case "response.output_text.delta":
          onText?.(event.delta);
          break;
        case "response.completed":
        case "response.incomplete":
          return event.response;
        case "response.failed":
          throw new AiProviderError(classifyOpenAiCode(event.response.error?.code, undefined, undefined));
        case "error":
          throw new AiProviderError(classifyOpenAiCode(event.code, undefined, undefined));
      }
    }
    throw new AiProviderError("AI_UNAVAILABLE");
  }

  function outcome(response: OpenAI.Responses.Response): Pick<AiTurnResult, "text" | "stop" | "toolCalls"> {
    const parts = response.output.flatMap((item) => (item.type === "message" ? item.content : []));
    const text = parts.map((p) => (p.type === "output_text" ? p.text : "")).join("");
    if (response.status === "incomplete") {
      return { text, toolCalls: [], stop: response.incomplete_details?.reason === "content_filter" ? "refusal" : "max_tokens" };
    }
    if (parts.some((p) => p.type === "refusal")) return { text, toolCalls: [], stop: "refusal" };
    const toolCalls = response.output.flatMap((item) =>
      item.type === "function_call" ? [{ id: item.call_id, name: item.name, input: parseToolInput(item.arguments) }] : [],
    );
    return { text, toolCalls, stop: toolCalls.length > 0 ? "tool_use" : "end" };
  }

  return {
    provider: "openai",
    model,

    runTurn: (request) =>
      callProvider({ signal: request.signal, timeoutMs: TURN_TIMEOUT_MS, classify: classifyOpenAiError }, async (signal) => {
        const response = await read(
          {
            instructions: request.system,
            input: toInput(request.messages),
            max_output_tokens: request.maxOutputTokens,
            ...reasoning(request.effort),
            ...(request.tools?.length
              ? {
                  tools: request.tools.map((t) => ({
                    type: "function" as const,
                    name: t.name,
                    description: t.description,
                    parameters: t.inputSchema,
                    strict: false,
                  })),
                }
              : {}),
          },
          signal,
          request.onText,
        );
        const raw: ProviderRaw<OutputItem[]> = { provider: "openai", content: response.output };
        return { ...outcome(response), usage: usageOf(response), raw };
      }),

    completeJson: (request) =>
      callProvider({ timeoutMs: request.timeoutMs ?? JSON_TIMEOUT_MS, classify: classifyOpenAiError }, async (signal) => {
        const response = await read(
          {
            instructions: request.system,
            input: [{ role: "user", content: request.prompt }],
            max_output_tokens: request.maxOutputTokens,
            ...reasoning(request.effort),
            text: {
              format: { type: "json_schema", name: request.schemaName, schema: strictJsonSchema(request.schema), strict: true },
            },
          },
          signal,
        );
        const { text, stop } = outcome(response);
        return jsonResult(text, stop, usageOf(response));
      }),

    verify: (caller) =>
      callProvider({ signal: caller, timeoutMs: VERIFY_TIMEOUT_MS, classify: classifyOpenAiError }, async (signal) => {
        assertModelPath(model);
        await client.models.retrieve(model, { signal });
      }),
  };
}
