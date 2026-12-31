import { describe, it } from "vitest";

describe("chat-controller: trạng thái màn trò chuyện", () => {
  it.todo("start, delta, done: chữ nối dần, bản cuối của máy chủ thay toàn bộ, số lượt đổi theo done");
  it.todo("luồng đứt sau start: đọc lại tin nhắn tới khi xong, không gửi lệnh dừng, không gửi lại câu hỏi");
  it.todo("luồng đứt trước start: báo chưa gửi được; Gửi lại dùng cùng clientMessageId");
  it.todo("mở cuộc có tin cuối đang streaming: theo dõi tiếp tới khi xong");
  it.todo("tải lại trang hoặc mở ở máy khác rồi Gửi lại câu hỏng: cùng clientMessageId, không thêm câu hỏi thứ hai");
  it.todo("bấm dừng trước khi có start: lệnh dừng được gửi ngay khi biết mã tin");
  it.todo("gửi câu mới khi đang trả lời: gọi lệnh dừng câu cũ, xong mới gửi câu mới; câu cũ thành đã dừng");
  it.todo("lệnh dừng lỗi hoặc quá 3 giây: vẫn gửi câu mới; câu khẩn cấp được trả lời");
  it.todo("lệnh dừng lỗi rồi nhận AI_BUSY: gỡ câu mới, trả chữ về ô soạn, câu cũ được theo dõi tiếp tới khi xong");
  it.todo("gửi câu mới khi câu cũ chưa có start: chờ có mã rồi dừng, câu mới nằm cùng cuộc");
  it.todo("rời màn khi đang trả lời: đóng luồng nhưng không gọi lệnh dừng");
  it.todo("cuộc bị xoá ở máy khác: báo không tìm thấy, lần gửi kế tiếp mở cuộc mới");
});
