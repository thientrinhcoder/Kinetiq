// Bộ nối Gemini (generateContent). Khoá đi trong header `x-goog-api-key`. Chữ ký suy luận nằm trên từng phần nội dung nên
// các phần được giữ nguyên, không gộp, để gửi lại.
import { ApiError, FinishReason, GoogleGenAI, ThinkingLevel, type Content, type GenerateContentConfig, type Part } from "@google/genai";
import {
  assertModelPath,
  asRecord,
  callProvider,
  codeFromStatus,
  JSON_TIMEOUT_MS,
  jsonResult,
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

/** Từ đời 3 mới nhận `thinkingLevel`. */
const LEVEL_MODEL = /^gemini-(?:[3-9]|\d{2,})/;
const LEVELS = { low: ThinkingLevel.LOW, medium: ThinkingLevel.MEDIUM, high: ThinkingLevel.HIGH } as const;
/** Mã tự đặt khi Gemini không trả `id` cho lời gọi; không gửi ngược lại cho hãng. */
const LOCAL_CALL_ID = "kinetiq-call-";

const REFUSAL_REASONS = new Set<FinishReason>([
  FinishReason.SAFETY,
  FinishReason.RECITATION,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

/** Thân lỗi của Google nằm trong `message` dạng JSON, có thể có tiền tố khi lỗi tới giữa luồng. Chỉ đọc để phân loại. */
function errorBody(error: ApiError): Record<string, unknown> {
  try {
    return asRecord(asRecord(JSON.parse(error.message.slice(error.message.indexOf("{")))).error);
  } catch {
    return {};
  }
}

export function classifyGoogleError(error: unknown): AiProviderErrorCode {
  if (!(error instanceof ApiError)) return "AI_UNAVAILABLE";
  const body = errorBody(error);
  const details = Array.isArray(body.details) ? body.details.map(asRecord) : [];
  const message = String(body.message ?? "");
  switch (error.status) {
    // Gemini trả 400 cho cả khoá sai lẫn dự án hết tiền trả trước hay chưa bật thanh toán.
    case 400:
      if (details.some((d) => d.reason === "API_KEY_INVALID") || /api key (?:not valid|expired)/i.test(message)) return "AI_KEY_INVALID";
      if (body.status === "FAILED_PRECONDITION" || /prepay|credit|billing/i.test(message)) return "AI_KEY_NO_CREDIT";
      return "AI_UNAVAILABLE";
    // Khoá bị lộ, bị khoá hay dự án bị chặn: người dùng phải thay khoá, đổi mô hình không giúp gì.
    case 403:
      return "AI_KEY_INVALID";
    default:
      return codeFromStatus(error.status);
  }
}

function toContents(messages: readonly AiTurnMessage[]): Content[] {
  return messages.flatMap((message): Content[] => {
    if (message.role === "user") return [{ role: "user", parts: [{ text: message.text }] }];
    if (message.role === "tool") {
      return [
        {
          role: "user",
          parts: message.results.map((r) => ({
            functionResponse: {
              ...(r.callId.startsWith(LOCAL_CALL_ID) ? {} : { id: r.callId }),
              name: r.name,
              response: r.isError ? { error: r.content } : { output: r.content },
            },
          })),
        },
      ];
    }
    const parts = rawContent<Part[]>("google", message.raw) ?? (message.text.trim() ? [{ text: message.text }] : []);
    return parts.length > 0 ? [{ role: "model", parts }] : [];
  });
}

export function createGoogleClient(credentials: AiCredentials, env?: NodeJS.ProcessEnv): AiClient {
  const { model } = credentials;
  const client = new GoogleGenAI({
    apiKey: credentials.apiKey,
    vertexai: false,
    httpOptions: { baseUrl: providerBaseUrl("google", env), retryOptions: { attempts: 2 } },
  });

  async function read(
    contents: Content[],
    config: GenerateContentConfig,
    effort: keyof typeof LEVELS | undefined,
    signal: AbortSignal,
    onText?: (text: string) => void,
  ): Promise<AiTurnResult> {
    const thinking = effort && LEVEL_MODEL.test(model) ? { thinkingConfig: { thinkingLevel: LEVELS[effort] } } : {};
    const stream = await client.models.generateContentStream({
      model,
      contents,
      config: { ...config, ...thinking, abortSignal: signal },
    });
    const parts: Part[] = [];
    let finish: FinishReason | undefined;
    let blocked = false;
    const usage = { inputTokens: 0, outputTokens: 0 };
    for await (const chunk of stream) {
      if (chunk.promptFeedback?.blockReason) blocked = true;
      const candidate = chunk.candidates?.[0];
      for (const part of candidate?.content?.parts ?? []) {
        parts.push(part);
        if (part.text && !part.thought) onText?.(part.text);
      }
      finish = candidate?.finishReason ?? finish;
      if (chunk.usageMetadata) {
        const u = chunk.usageMetadata;
        usage.inputTokens = u.promptTokenCount ?? 0;
        usage.outputTokens = (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0);
      }
    }
    const raw: ProviderRaw<Part[]> = { provider: "google", content: parts };
    const text = parts.map((p) => (p.thought ? "" : (p.text ?? ""))).join("");
    const done = (stop: AiTurnResult["stop"], toolCalls: AiTurnResult["toolCalls"] = []) => ({ text, toolCalls, stop, usage, raw });
    if (blocked || (finish && REFUSAL_REASONS.has(finish))) return done("refusal");
    if (finish === FinishReason.MAX_TOKENS) return done("max_tokens");
    // Không có lý do dừng là luồng đứt; lý do khác (lời gọi hỏng, phản hồi hỏng) cũng không dùng được.
    if (finish !== FinishReason.STOP) throw new AiProviderError("AI_UNAVAILABLE");
    const toolCalls = parts.flatMap((p, i) =>
      p.functionCall ? [{ id: p.functionCall.id ?? `${LOCAL_CALL_ID}${i}`, name: p.functionCall.name ?? "", input: p.functionCall.args ?? {} }] : [],
    );
    return done(toolCalls.length > 0 ? "tool_use" : "end", toolCalls);
  }

  return {
    provider: "google",
    model,

    runTurn: (request) =>
      callProvider({ signal: request.signal, timeoutMs: TURN_TIMEOUT_MS, classify: classifyGoogleError }, (signal) =>
        read(
          toContents(request.messages),
          {
            systemInstruction: request.system,
            maxOutputTokens: request.maxOutputTokens,
            ...(request.tools?.length
              ? {
                  tools: [
                    {
                      functionDeclarations: request.tools.map((t) => ({
                        name: t.name,
                        description: t.description,
                        parametersJsonSchema: t.inputSchema,
                      })),
                    },
                  ],
                }
              : {}),
          },
          request.effort,
          signal,
          request.onText,
        ),
      ),

    completeJson: (request) =>
      callProvider({ timeoutMs: request.timeoutMs ?? JSON_TIMEOUT_MS, classify: classifyGoogleError }, async (signal) => {
        const { text, stop, usage } = await read(
          [{ role: "user", parts: [{ text: request.prompt }] }],
          {
            systemInstruction: request.system,
            maxOutputTokens: request.maxOutputTokens,
            responseMimeType: "application/json",
            responseJsonSchema: strictJsonSchema(request.schema),
          },
          request.effort,
          signal,
        );
        return jsonResult(text, stop, usage);
      }),

    verify: (caller) =>
      callProvider({ signal: caller, timeoutMs: VERIFY_TIMEOUT_MS, classify: classifyGoogleError }, async (signal) => {
        assertModelPath(model);
        const found = await client.models.get({ model, config: { abortSignal: signal } });
        // Mô hình nhúng, ảnh hay giọng nói có thật nhưng không trả lời được.
        if (found.supportedActions && !found.supportedActions.includes("generateContent")) throw new AiProviderError("AI_MODEL_NOT_FOUND");
      }),
  };
}
