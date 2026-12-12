import { describe, it } from "vitest";

describe("parseMode", () => {
  it.todo("chuỗi rỗng hoặc normal trả chế độ bình thường");
  it.todo("đọc expire-after-token, rate-limit=N, retry-after=S, fail-after=N, server-error-after=N");
  it.todo("ghép nhiều mục cách nhau bởi dấu phẩy, bỏ khoảng trắng thừa");
  it.todo("retry-after=none bỏ header Retry-After");
  it.todo("đọc overlap-activity; mặc định (chuỗi rỗng) là tắt");
  it.todo("đọc late-hr=2026-11-10 và drop-activity=2026-11-10; mặc định cả hai là null");
  it.todo("late-hr hoặc drop-activity thiếu ngày, sai dạng (2026-11-1) ném ModeParseError tiếng Việt");
  it.todo("retry-after-date: 429 gửi Retry-After dạng ngày giờ HTTP 'Wed, 09 Dec 2026 07:02:00 GMT' = bây giờ + S giây");
  it.todo("số âm, số thập phân hoặc thiếu số ném ModeParseError tiếng Việt");
  it.todo("tên chế độ lạ ném ModeParseError liệt kê các chế độ hợp lệ");
  it.todo("đọc detail-error=21234567890 thành mã buổi tập; mặc định là null");
  it.todo("detail-error thiếu mã hoặc mã không phải số (abc) ném ModeParseError tiếng Việt");
});

describe("ModeState.next", () => {
  it.todo("rate-limit=2 trả 429 cho đúng 2 lời gọi kế tiếp rồi chạy bình thường");
  it.todo("fail-after=3 cho 3 lời gọi qua rồi đóng kết nối mọi lời gọi sau");
  it.todo("fail-after=0 đóng kết nối ngay từ lời gọi đầu");
  it.todo("server-error-after=N trả 503 sau N lời gọi");
  it.todo("expire-after-token trả 401 cho mọi lời gọi sau khi đặt chế độ");
  it.todo("đóng kết nối được ưu tiên trước 503, 429 và 401 khi kết hợp nhiều chế độ");
  it.todo("describe trả số lời gọi và số 429 còn lại");
  it.todo("overlap-activity không đổi hành động của lời gọi (vẫn pass) và kết hợp được với chế độ lỗi");
});
