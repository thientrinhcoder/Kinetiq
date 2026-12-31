import type { Response } from "express";
import type { AiChatErrorCode, AiChatEvent } from "@kinetiq/contracts";

const HEARTBEAT_MS = 15_000;

/** Câu cho người đọc log hay client cũ; app web tự chọn câu và nút theo mã. */
export const CHAT_ERROR_MESSAGES: Record<AiChatErrorCode, string> = {
  AI_CONSENT_REQUIRED: "Bạn cần cho phép dùng AI trước.",
  AI_NOT_CONFIGURED: "Chưa có khoá AI nào để dùng.",
  AI_QUOTA_EXCEEDED: "Bạn đã dùng hết lượt hỏi hôm nay.",
  AI_BUSY: "Trợ lý đang trả lời câu trước, vui lòng đợi.",
  AI_KEY_INVALID: "Hãng AI không nhận khoá của bạn.",
  AI_KEY_NO_CREDIT: "Tài khoản ở hãng AI hết tiền hoặc chạm hạn mức.",
  AI_MODEL_NOT_FOUND: "Khoá này không dùng được mô hình đã chọn.",
  AI_RATE_LIMITED: "Hãng AI đang giới hạn tốc độ, vui lòng thử lại sau khoảng một phút.",
  AI_REFUSED: "Mô hình từ chối trả lời câu này.",
  AI_UNAVAILABLE: "Trợ lý chưa trả lời được, vui lòng thử lại.",
};

/** Câu thêm vào khi lượt hỏi đã được trả lại. */
export const REFUNDED_NOTE = "Câu này không bị trừ lượt.";

/** Không dùng 401 hay 403: app hiểu hai mã đó là phiên đăng nhập có vấn đề. */
const STATUS: Partial<Record<AiChatErrorCode, number>> = {
  AI_CONSENT_REQUIRED: 409,
  AI_BUSY: 409,
  AI_QUOTA_EXCEEDED: 429,
  AI_RATE_LIMITED: 429,
  AI_NOT_CONFIGURED: 503,
  AI_UNAVAILABLE: 503,
};

/** Lượt hỏi bị từ chối trước khi mở luồng. */
export class ChatRejected extends Error {
  constructor(readonly code: AiChatErrorCode) {
    super(code);
  }
}

export function sendRejection(res: Response, code: AiChatErrorCode): void {
  res.status(STATUS[code] ?? 422).json({ error: { code, message: CHAT_ERROR_MESSAGES[code] } });
}

/**
 * Một luồng SSE tới app. Kết nối đứt thì mọi lần gửi sau thành không làm gì: câu trả lời vẫn được viết tiếp và lưu, app
 * đọc lại bằng danh sách tin nhắn.
 */
export class ChatStream {
  private open = true;
  private readonly heartbeat: NodeJS.Timeout;

  constructor(private readonly res: Response) {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    // `no-transform`: proxy nén thì gom chữ lại, app không thấy chữ chạy.
    res.setHeader("Cache-Control", "no-store, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();
    this.heartbeat = setInterval(() => this.write(": ping\n\n"), HEARTBEAT_MS);
    res.on("close", () => this.stop());
    res.on("error", () => this.stop());
  }

  send(event: AiChatEvent): void {
    this.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
  }

  end(): void {
    if (this.open) this.res.end();
    this.stop();
  }

  private write(chunk: string): void {
    if (this.open && !this.res.writableEnded) this.res.write(chunk);
  }

  private stop(): void {
    this.open = false;
    clearInterval(this.heartbeat);
  }
}
