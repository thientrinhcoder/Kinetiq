import { describe, it } from "vitest";

describe("chat-stream: gửi câu hỏi và đọc luồng", () => {
  it.todo("mảnh byte cắt giữa chữ có dấu hay emoji: chữ ghép lại đúng, không có ký tự thay thế");
  it.todo("máy chủ trả 429 AI_QUOTA_EXCEEDED trước luồng: ném ChatRejectedError với đúng mã");
  it.todo("luồng đóng khi chưa có done hay error: ném ChatStreamBrokenError");
  it.todo("im lặng quá 45 giây: ném ChatStreamBrokenError; có `: ping` trong lúc đó thì không");
  it.todo("sự kiện loại lạ hoặc sai hợp đồng: không làm hỏng các sự kiện sau");
  it.todo("huỷ bằng AbortSignal: đóng kết nối, không báo lỗi cho người dùng");
});
