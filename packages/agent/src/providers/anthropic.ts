// Bộ nối Claude (Messages API). Luôn đọc theo luồng, giữ khối suy luận nguyên vẹn để gửi lại trong vòng gọi công cụ.
import Anthropic from "@anthropic-ai/sdk";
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
  asRecord,
  type ProviderRaw,
} from "./shared.js";
import {
  AiProviderError,
  type AiClient,
  type AiCredentials,
  type AiProviderErrorCode,
  type AiTurnMessage,
  type AiTurnResult,
  type AiUsageTokens,
} from "./types.js";

type Beta = Anthropic.Beta.BetaMessage;
type ContentParam = Anthropic.Beta.BetaContentBlockParam;

/** Mô hình đời cũ không nhận suy luận thích ứng và `effort`. */
const LEGACY_MODEL = /^claude-(?:3|haiku-4|sonnet-4-(?:2|5)|opus-4-(?:0|1|2|5))/;
/**
 * Mô hình có bộ phân loại hay từ chối nhầm và được phép nhờ mô hình Claude khác viết thay ngay trong cùng lời gọi. Dữ
 * liệu vẫn chỉ ở Anthropic. Haiku và đời cũ không có trong danh sách vì API không hỗ trợ.
 */
const FALLBACK_MODEL = /^claude-(?:opus-5|sonnet-5-[56]|fable-5)/;
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export function classifyAnthropicError(error: unknown): AiProviderErrorCode {
  // Lỗi gửi giữa luồng không có mã HTTP, chỉ có `error.type`.
  if (!(error instanceof Anthropic.APIError)) return "AI_UNAVAILABLE";
  const body = asRecord(asRecord(error.error).error);
  if (asRecord(body.details).error_code === "enforced_spend_limit_reached") return "AI_KEY_NO_CREDIT";
  switch (body.type) {
    case "authentication_error":
      return "AI_KEY_INVALID";
    case "billing_error":
      return "AI_KEY_NO_CREDIT";
    case "rate_limit_error":
      return "AI_RATE_LIMITED";
    case "not_found_error":
      return "AI_MODEL_NOT_FOUND";
    // Hết tiền hay chạm trần tự đặt có thể trả 400 không kèm mã riêng.
    case "invalid_request_error":
      if (/credit balance|usage limit|spend limit/i.test(String(body.message))) return "AI_KEY_NO_CREDIT";
      break;
  }
  return codeFromStatus(error.status);
}

function toMessages(messages: readonly AiTurnMessage[]): Anthropic.Beta.BetaMessageParam[] {
  const out: Anthropic.Beta.BetaMessageParam[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      out.push({ role: "user", content: message.text });
    } else if (message.role === "tool") {
      // Mọi kết quả của một lượt phải nằm trong cùng một tin.
      out.push({
        role: "user",
        content: message.results.map((r) => ({
          type: "tool_result" as const,
          tool_use_id: r.callId,
          content: r.content,
          ...(r.isError ? { is_error: true } : {}),
        })),
      });
    } else {
      const raw = rawContent<ContentParam[]>("anthropic", message.raw);
      const content: ContentParam[] = raw ?? [
        ...(message.text.trim() ? [{ type: "text" as const, text: message.text }] : []),
        ...(message.toolCalls ?? []).map((c) => ({ type: "tool_use" as const, id: c.id, name: c.name, input: c.input ?? {} })),
      ];
      if (content.length > 0) out.push({ role: "assistant", content });
    }
  }
  return out;
}

/**
 * Nội dung để gửi lại. Khi mô hình khác viết tiếp giữa chừng, suy luận và lời gọi công cụ đứng trước điểm chuyển thuộc
 * mô hình đã từ chối nên API không nhận lại; phần còn lại giữ nguyên.
 */
function replayable(content: Beta["content"]): Beta["content"] {
  const boundary = content.findLastIndex((b) => b.type === "fallback");
  if (boundary < 0) return content;
  const dropped = new Set<string>(["thinking", "redacted_thinking", "tool_use"]);
  return content.filter((b, i) => i >= boundary || !dropped.has(b.type));
}

function usageOf(message: Beta): AiUsageTokens {
  const u = message.usage;
  return {
    inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0),
    outputTokens: u.output_tokens,
  };
}

function stopOf(reason: string | null): AiTurnResult["stop"] {
  switch (reason) {
    case "end_turn":
    case "stop_sequence":
      return "end";
    case "tool_use":
      return "tool_use";
    case "max_tokens":
    case "model_context_window_exceeded":
      return "max_tokens";
    case "refusal":
      return "refusal";
    // `schema_enforcement_failed` và lý do lạ: nội dung không dùng được, không chạy công cụ nào.
    default:
      throw new AiProviderError("AI_UNAVAILABLE");
  }
}

export function createAnthropicClient(credentials: AiCredentials, env?: NodeJS.ProcessEnv): AiClient {
  const { model } = credentials;
  const client = new Anthropic({
    apiKey: credentials.apiKey,
    authToken: null,
    baseURL: providerBaseUrl("anthropic", env),
    maxRetries: 1,
    logLevel: "off",
  });
  const modern = !LEGACY_MODEL.test(model);
  const fallback = FALLBACK_MODEL.test(model) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {};
  const thinking = modern ? { thinking: { type: "adaptive" as const } } : {};

  return {
    provider: "anthropic",
    model,

    runTurn: (request) =>
      callProvider({ signal: request.signal, timeoutMs: TURN_TIMEOUT_MS, classify: classifyAnthropicError }, async (signal) => {
        const stream = client.beta.messages.stream(
          {
            model,
            max_tokens: request.maxOutputTokens,
            system: request.system,
            messages: toMessages(request.messages),
            cache_control: { type: "ephemeral" },
            ...thinking,
            ...fallback,
            ...(modern && request.effort ? { output_config: { effort: request.effort } } : {}),
            ...(request.tools?.length
              ? {
                  tools: request.tools.map((t) => ({
                    name: t.name,
                    description: t.description,
                    input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
                    eager_input_streaming: true,
                  })),
                }
              : {}),
          },
          { signal },
        );
        // Giữ JSON gốc của từng lời gọi: bộ đọc khoan dung của SDK biến JSON đứt đoạn thành đối tượng trông hợp lệ.
        const inputs = new Map<number, string>();
        for await (const event of stream) {
          if (event.type !== "content_block_delta") continue;
          if (event.delta.type === "text_delta") request.onText?.(event.delta.text);
          else if (event.delta.type === "input_json_delta") {
            inputs.set(event.index, (inputs.get(event.index) ?? "") + event.delta.partial_json);
          }
        }
        const message = await stream.finalMessage();
        const stop = stopOf(message.stop_reason);
        const boundary = message.content.findLastIndex((b) => b.type === "fallback");
        const toolCalls =
          stop === "tool_use"
            ? message.content.flatMap((b, i) =>
                b.type === "tool_use" && i > boundary ? [{ id: b.id, name: b.name, input: parseToolInput(inputs.get(i) ?? "") }] : [],
              )
            : [];
        const raw: ProviderRaw<Beta["content"]> = { provider: "anthropic", content: replayable(message.content) };
        return {
          text: message.content.map((b) => (b.type === "text" ? b.text : "")).join(""),
          toolCalls,
          stop,
          usage: usageOf(message),
          raw,
        };
      }),

    completeJson: (request) =>
      callProvider({ timeoutMs: request.timeoutMs ?? JSON_TIMEOUT_MS, classify: classifyAnthropicError }, async (signal) => {
        const message = await client.beta.messages
          .stream(
            {
              model,
              max_tokens: request.maxOutputTokens,
              system: request.system,
              messages: [{ role: "user", content: request.prompt }],
              ...thinking,
              ...fallback,
              output_config: {
                ...(modern && request.effort ? { effort: request.effort } : {}),
                format: { type: "json_schema", schema: strictJsonSchema(request.schema) },
              },
            },
            { signal },
          )
          .finalMessage();
        const text = message.content.findLast((b) => b.type === "text")?.text;
        return jsonResult(text, stopOf(message.stop_reason), usageOf(message));
      }),

    verify: (caller) =>
      callProvider(
        {
          signal: caller,
          timeoutMs: VERIFY_TIMEOUT_MS,
          // Khoá không gắn với một workspace trả 400 ở mọi lời gọi: với người dùng, đó là khoá không dùng được.
          classify: (e) => (e instanceof Anthropic.BadRequestError ? "AI_KEY_INVALID" : classifyAnthropicError(e)),
        },
        async (signal) => {
          assertModelPath(model);
          await client.models.retrieve(model, {}, { signal });
        },
      ),
  };
}
