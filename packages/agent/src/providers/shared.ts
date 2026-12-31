// Phần dùng chung của bốn bộ nối: địa chỉ cố định của hãng, hạn thời gian, lược đồ JSON chặt và cách quy lỗi về mã chung.
import type { AiProvider } from "@kinetiq/contracts";
import { AiProviderError, type AiProviderErrorCode, type AiTurnResult, type AiUsageTokens } from "./types.js";

/** Địa chỉ gốc cố định; người dùng không nhập được URL nên không có đường SSRF. */
const BASE_URLS: Record<AiProvider, string> = {
  anthropic: "https://api.anthropic.com",
  openai: "https://api.openai.com/v1",
  google: "https://generativelanguage.googleapis.com",
  openrouter: "https://openrouter.ai/api/v1",
};

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);

/**
 * Địa chỉ gọi của hãng. `AI_TEST_BASE_URL_<HÃNG>` chỉ để kiểm thử với máy chủ giả trên máy mình: bị từ chối khi
 * `NODE_ENV=production` hoặc khi trỏ ra ngoài loopback. Luôn truyền thẳng vào SDK để biến môi trường kiểu
 * `ANTHROPIC_BASE_URL` không đổi được nơi nhận khoá.
 */
export function providerBaseUrl(provider: AiProvider, env: NodeJS.ProcessEnv = process.env): string {
  const name = `AI_TEST_BASE_URL_${provider.toUpperCase()}`;
  const override = env[name]?.trim();
  if (!override) return BASE_URLS[provider];
  if (env.NODE_ENV === "production") throw new Error(`${name} chỉ dùng khi kiểm thử, không được đặt ở môi trường thật`);
  if (!URL.canParse(override) || !LOOPBACK_HOSTS.has(new URL(override).hostname)) {
    throw new Error(`${name} phải là URL trên máy này (127.0.0.1 hoặc localhost)`);
  }
  return override.replace(/\/+$/, "");
}

/** Trần của một lượt trả lời, kể cả lúc suy luận: luồng treo không giữ yêu cầu mãi. */
export const TURN_TIMEOUT_MS = 180_000;
export const JSON_TIMEOUT_MS = 60_000;
export const VERIFY_TIMEOUT_MS = 15_000;

export type ClassifyError = (error: unknown) => AiProviderErrorCode;

/**
 * Chạy một lời gọi hãng dưới hạn thời gian và quy mọi lỗi về `AiProviderError`. Người gọi huỷ thì ném `AbortError`;
 * quá hạn thì `AI_UNAVAILABLE`. Lỗi gốc của SDK bị bỏ, không gắn vào `cause`: nó có thể lặp lại khoá hay nội dung.
 */
export async function callProvider<T>(
  options: { signal?: AbortSignal | undefined; timeoutMs: number; classify: ClassifyError },
  run: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const { signal: caller, timeoutMs, classify } = options;
  const aborted = () => new DOMException("Đã huỷ lời gọi AI", "AbortError");
  if (caller?.aborted) throw aborted();
  const deadline = AbortSignal.timeout(timeoutMs);
  const signal = caller ? AbortSignal.any([caller, deadline]) : deadline;
  try {
    const value = await run(signal);
    // SDK có thể kết thúc luồng êm khi bị huỷ; kết quả dở không được coi là câu trả lời trọn vẹn.
    if (signal.aborted) throw signal.reason;
    return value;
  } catch (error) {
    if (caller?.aborted) throw aborted();
    if (error instanceof AiProviderError) throw error;
    if (deadline.aborted) throw new AiProviderError("AI_UNAVAILABLE", undefined, undefined, true);
    throw new AiProviderError(classify(error), httpStatus(error));
  }
}

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

export function httpStatus(error: unknown): number | undefined {
  const { status } = asRecord(error);
  return typeof status === "number" ? status : undefined;
}

/** Mã chung theo HTTP khi hãng không cho dấu hiệu rõ hơn. */
export function codeFromStatus(status: number | undefined): AiProviderErrorCode {
  switch (status) {
    case 401:
      return "AI_KEY_INVALID";
    case 402:
      return "AI_KEY_NO_CREDIT";
    // Khoá đúng nhưng không được dùng mô hình này (quyền, vùng), hoặc mô hình không có.
    case 403:
    case 404:
      return "AI_MODEL_NOT_FOUND";
    case 429:
      return "AI_RATE_LIMITED";
    default:
      return "AI_UNAVAILABLE";
  }
}

/** Đọc JSON tham số công cụ; hỏng thì `undefined` để nơi chạy công cụ báo lỗi lại cho mô hình. */
export function parseToolInput(json: string): unknown {
  if (json.trim() === "") return {};
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** Kết quả của `completeJson`. Lượt bị từ chối, cụt hay trả JSON hỏng vẫn báo token đã dùng qua lỗi. */
export function jsonResult(text: string | undefined, stop: AiTurnResult["stop"], usage: AiUsageTokens): { value: unknown; usage: AiUsageTokens } {
  if (stop === "refusal") throw new AiProviderError("AI_REFUSED", undefined, usage);
  if (stop !== "end") throw new AiProviderError("AI_UNAVAILABLE", undefined, usage);
  try {
    return { value: JSON.parse(text ?? ""), usage };
  } catch {
    throw new AiProviderError("AI_UNAVAILABLE", undefined, usage);
  }
}

const KEPT_KEYWORDS = ["type", "description", "enum", "const", "$ref"] as const;

/**
 * Lược đồ mà cả bốn hãng cùng nhận ở chế độ chặt: mọi đối tượng cấm trường lạ và mọi trường là bắt buộc; ràng buộc độ
 * dài hay khoảng số bị bỏ vì có hãng trả 400. Người gọi kiểm lại bằng Zod nên không mất ràng buộc nào.
 */
export function strictJsonSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const nested = (value: unknown) => strictJsonSchema(asRecord(value));
  const mapValues = (value: unknown) => Object.fromEntries(Object.entries(asRecord(value)).map(([k, v]) => [k, nested(v)]));
  const out: Record<string, unknown> = {};
  for (const key of KEPT_KEYWORDS) if (schema[key] !== undefined) out[key] = schema[key];
  if (schema.$defs !== undefined) out.$defs = mapValues(schema.$defs);
  if (schema.items !== undefined) out.items = nested(schema.items);
  const variants = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(variants)) out.anyOf = variants.map(nested);
  if (schema.type === "object") {
    out.properties = mapValues(schema.properties);
    out.required = Object.keys(asRecord(schema.properties));
    out.additionalProperties = false;
  }
  return out;
}

/** Nội dung gốc của hãng kèm tên hãng: chỉ gửi lại cho đúng hãng đã sinh ra nó. */
export interface ProviderRaw<T> {
  provider: AiProvider;
  content: T;
}

export function rawContent<T>(provider: AiProvider, raw: unknown): T | null {
  const { provider: from, content } = asRecord(raw);
  return from === provider && content !== undefined ? (content as T) : null;
}

/** Mã mô hình được ghép vào đường dẫn khi kiểm khoá; không cho leo thư mục. */
export function assertModelPath(model: string): void {
  if (model.split("/").some((part) => part === "" || part === "." || part === "..")) {
    throw new AiProviderError("AI_MODEL_NOT_FOUND");
  }
}
