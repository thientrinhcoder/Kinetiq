import { describe, it } from "vitest";

describe("Đồng ý gửi dữ liệu cho AI", () => {
  it.todo("Gạt bật khi chưa tích ô tuổi: không gọi API, báo lỗi dưới ô và đưa tiêu điểm về ô tích");
  it.todo("Tích ô tuổi rồi bật: gửi processing true, history false; công tắc giữ vị trí cũ tới khi API trả");
  it.todo("Tắt AI: gửi cả hai false, không hỏi lại, đọc câu Đã tắt AI");
  it.todo("API lỗi: công tắc giữ vị trí cũ và hiện Chưa lưu được lựa chọn. Hãy thử lại.");
  it.todo("version cũ và acceptedAt có giá trị: hiện dải thông báo dữ liệu đã đổi, công tắc tắt");
  it.todo("Hãng là openrouter: thông báo nêu cả hãng làm mô hình; chưa có hãng: hãng AI bạn chọn");
  it.todo("Mở bằng ?tu=tro-ly rồi bật: Quay lại trợ lý; không có tham số: Mở trợ lý");
});
