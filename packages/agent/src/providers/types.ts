// Giao diện chung tới nhà cung cấp mô hình. Mỗi hãng có một bộ nối riêng; vòng lặp trò chuyện và bộ viết nhận định chỉ
// biết giao diện này. Khoá API không bao giờ xuất hiện trong lỗi hay log.
import type { AiChatErrorCode, AiProvider } from "@kinetiq/contracts";

/** Khoá và mô hình của một lượt gọi. `source`: khoá của người dùng hay của máy chủ. */
export interface AiCredentials {
  provider: AiProvider;
  model: string;
  apiKey: string;
  source: "own" | "default";
}

/** Công cụ cho mô hình gọi; `inputSchema` là JSON Schema của một đối tượng, không có trường nào chỉ người dùng. */
export interface AiToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface AiToolCall {
  id: string;
  name: string;
  /** Đã đọc JSON nhưng chưa kiểm lược đồ; đọc hỏng thì `undefined`. Nơi chạy công cụ phải kiểm. */
  input: unknown;
}

export interface AiToolResult {
  callId: string;
  name: string;
  content: string;
  isError?: boolean;
}

/**
 * Một lượt trong hội thoại gửi mô hình. Lượt `assistant` của cùng vòng gọi công cụ phải kèm `raw` (nội dung gốc của
 * hãng, có khối suy luận và chữ ký) để gửi lại nguyên vẹn; lượt cũ đọc từ kho chỉ có `text`.
 */
export type AiTurnMessage =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; toolCalls?: AiToolCall[]; raw?: unknown }
  | { role: "tool"; results: AiToolResult[] };

export interface AiUsageTokens {
  inputTokens: number;
  outputTokens: number;
}

export interface AiTurnRequest {
  system: string;
  messages: readonly AiTurnMessage[];
  tools?: readonly AiToolSpec[];
  maxOutputTokens: number;
  effort?: "low" | "medium" | "high";
  signal?: AbortSignal;
  /** Nhận chữ trả lời theo mảnh, đúng thứ tự; không nhận chữ suy luận. */
  onText?: (text: string) => void;
}

export interface AiTurnResult {
  text: string;
  toolCalls: AiToolCall[];
  /** `tool_use` là lúc duy nhất được chạy công cụ. */
  stop: "end" | "tool_use" | "max_tokens" | "refusal";
  usage: AiUsageTokens;
  /** Nội dung gốc của hãng, đặt vào `AiTurnMessage.raw` khi gọi tiếp. */
  raw: unknown;
}

export interface AiJsonRequest {
  system: string;
  prompt: string;
  /** Tên lược đồ, chỉ chữ thường và gạch dưới. */
  schemaName: string;
  schema: Record<string, unknown>;
  maxOutputTokens: number;
  effort?: "low" | "medium" | "high";
  timeoutMs?: number;
}

export interface AiClient {
  readonly provider: AiProvider;
  readonly model: string;
  /** Một lượt trả lời, có thể kèm lời gọi công cụ. Người gọi huỷ bằng `signal` thì ném `AbortError`. */
  runTurn(request: AiTurnRequest): Promise<AiTurnResult>;
  /** Một đối tượng JSON theo lược đồ; người gọi vẫn phải kiểm bằng Zod. */
  completeJson(request: AiJsonRequest): Promise<{ value: unknown; usage: AiUsageTokens }>;
  /** Kiểm khoá và mô hình bằng lời gọi rẻ nhất của hãng; hỏng thì ném `AiProviderError`. */
  verify(signal?: AbortSignal): Promise<void>;
}

export type AiProviderErrorCode = Extract<
  AiChatErrorCode,
  "AI_KEY_INVALID" | "AI_KEY_NO_CREDIT" | "AI_MODEL_NOT_FOUND" | "AI_RATE_LIMITED" | "AI_REFUSED" | "AI_UNAVAILABLE"
>;

/** Lỗi đã quy về mã chung. `message` không mang phản hồi của hãng: phản hồi có thể lặp lại khoá hay nội dung. */
export class AiProviderError extends Error {
  constructor(
    readonly code: AiProviderErrorCode,
    readonly status?: number,
    /** Token đã dùng khi hãng có trả lời nhưng câu trả lời không dùng được (từ chối, cụt, JSON hỏng). */
    readonly usage?: AiUsageTokens,
    /** Mô hình đã sinh chữ hoặc bị ngắt vì quá hạn khi đang chạy: lượt đã tốn tiền dù không có kết quả. */
    readonly outputSpent: boolean = (usage?.outputTokens ?? 0) > 0,
  ) {
    super(`AiProviderError: ${code}${status === undefined ? "" : ` (HTTP ${status})`}`);
    this.name = "AiProviderError";
  }
}
