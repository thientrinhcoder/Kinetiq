import { describe, it } from "vitest";

describe("POST /api/me/ai/chat: trước khi mở luồng", () => {
  it.todo("text rỗng, quá 2.000 ký tự hay có trường userId: 400 VALIDATION_FAILED, không lưu gì");
  it.todo("chưa đồng ý dùng AI: 409 AI_CONSENT_REQUIRED, không tạo hội thoại, client mô hình không được dựng");
  it.todo("không có khoá riêng lẫn khoá máy chủ: 503 AI_NOT_CONFIGURED");
  it.todo("khoá riêng ở trạng thái invalid: 422 AI_KEY_INVALID, không chuyển sang khoá máy chủ");
  it.todo("đã dùng 30/30 lượt: 429 AI_QUOTA_EXCEEDED, số đã dùng vẫn 30, không gọi mô hình");
  it.todo("conversationId của người khác: 404 NOT_FOUND, không tính lượt");
  it.todo("hai câu gửi cùng lúc: câu thứ hai nhận 409 AI_BUSY");
});

describe("POST /api/me/ai/chat: trả lời", () => {
  it.todo("câu hỏi thường: sự kiện start, tool, delta, done theo thứ tự; ghép các delta bằng content của done");
  it.todo("mất kết nối sau delta đầu: câu trả lời vẫn chạy tới complete và đọc lại được đủ chữ");
  it.todo("GET messages: câu hỏi có clientMessageId lúc gửi, câu trả lời có null");
  it.todo("đang viết: GET messages trả trạng thái streaming kèm phần chữ đã kiểm");
  it.todo("hãng AI lỗi 429: sự kiện error AI_RATE_LIMITED, dòng failed, số lượt đã dùng trở lại như trước");
  it.todo("gửi lại cùng clientMessageId sau lỗi: vẫn một câu hỏi, câu trả lời cùng mã đổi thành complete");
  it.todo("gửi lại cùng clientMessageId khi đã complete: trả lại câu cũ, không gọi mô hình, không tính lượt");
  it.todo("khoá riêng bị hãng từ chối giữa chừng: ai_keys.status thành invalid; người dùng vừa thay khoá mới thì giữ active");
  it.todo("quá 4 phút hoặc máy chủ tắt: dòng failed AI_UNAVAILABLE và trả lại lượt, không phải stopped");
  it.todo("biên: dòng streaming không có trong bộ nhớ sau khi khởi động lại thành failed ở lần đọc kế tiếp");
});

describe("POST /api/me/ai/chat: khẩn cấp", () => {
  it.todo("'đau ngực, khó thở' khi chưa đồng ý, chưa có khoá, hết lượt: trả câu 115, emergency true, lượt không đổi");
  it.todo("đang có câu khác chạy: vẫn trả lời ngay, câu kia không bị dừng");
  it.todo("kho dữ liệu lỗi: luồng vẫn có đủ start, delta, done với câu 115");
});

describe("POST /api/me/ai/chat/:messageId/stop", () => {
  it.todo("đang viết: 204, dòng thành stopped với đúng phần chữ đã phát, luồng kết thúc bằng done");
  it.todo("đã kết thúc: 204, không đổi gì; mã của người khác hay không phải UUID: 404");
});

describe("Hội thoại", () => {
  it.todo("danh sách: mới dùng gần nhất đứng đầu, tên là đầu câu hỏi đầu tiên, tối đa 60 ký tự và cắt ở khoảng trắng");
  it.todo("xoá hội thoại: tin nhắn mất theo, ghi nhớ còn nguyên; đang viết thì dừng");
});

describe("Công cụ của trợ lý", () => {
  it.todo("mọi công cụ từ chối trường lạ như userId hay person và không lược đồ nào có trường chỉ người");
  it.todo("get_sleep ngày 2026-12-15 cho cùng thời lượng, giờ ngủ, giờ dậy với GET /api/metrics/sleep");
  it.todo("chưa cho đọc lịch sử: get_sleep hôm qua, get_trend, get_history, get_habit_impact trả 'người dùng chưa cho đọc lịch sử'; get_sleep hôm nay chạy và không có nền cá nhân");
  it.todo("get_history theo tháng: trung bình mỗi tháng và chênh lệch bằng hiệu hai số đang hiện");
  it.todo("get_journal không trả mục riêng tư, kể cả tên");
  it.todo("save_memory khi đã có 50 ghi nhớ: báo đã đủ, không ghi thêm");
  it.todo("log_journal thêm 'Cà phê 2 tách': mục khác của ngày, kể cả mục riêng tư, giữ nguyên");
});
