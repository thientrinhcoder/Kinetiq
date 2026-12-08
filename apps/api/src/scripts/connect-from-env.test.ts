import { describe, it } from "vitest";

describe("sources:connect-from-env: tham số", () => {
  it.todo("--email Owner@Kinetiq.Local và --email=owner@kinetiq.local đều nhận, email chuyển chữ thường");
  it.todo("bỏ qua dấu -- do pnpm chuyển tiếp");
  it.todo("lỗi: thiếu --email hoặc --email không có giá trị thì thoát mã 2 kèm cách dùng");
  it.todo("lỗi: --key, --api-key=… bị từ chối với lời \"Không nhận key qua tham số dòng lệnh\", không lặp lại giá trị");
  it.todo("lỗi: tham số lạ chỉ nêu tên tham số, không nêu giá trị");
});

describe("sources:connect-from-env: biến môi trường", () => {
  it.todo("đọc key từ GARMIN_PERSONAL_API_KEY_OWNER, cắt khoảng trắng hai đầu");
  it.todo("lỗi: thiếu GARMIN_PERSONAL_API_KEY_OWNER thì thoát mã 2, không kết nối database");
  it.todo("lỗi: key ngắn hơn 20 ký tự thì thoát mã 2 với lời \"Key quá ngắn…\", không in key");
  it.todo("lỗi: thiếu KINETIQ_ENCRYPTION_KEY thì thoát khác 0 với lời tiếng Việt, không in giá trị");
  it.todo("GARMIN_PERSONAL_API_BASE_URL=http://127.0.0.1:4639 thì kiểm tra với máy chủ giả lập; thiếu thì Garmin thật");
});

describe("sources:connect-from-env: chạy", () => {
  it.todo("key hợp lệ: lưu mã hoá cho đúng người qua withUserContext của chính họ, in \"ok=true errorCode=null status=active\", thoát 0");
  it.todo("key sai: in \"ok=false errorCode=INVALID_KEY status=invalid\" kèm lời tiếng Việt, thoát 1");
  it.todo("429: in retryAfterSec khi Garmin gửi Retry-After, thoát 1");
  it.todo("lỗi: email không có trong bảng user thì thoát 1 với lời \"Không có người dùng …\", không ghi gì");
  it.todo("stdout và stderr không chứa key, token hay bản mã trong mọi ca (grep đếm 0)");
  it.todo("luôn đóng pool kết nối database kể cả khi lỗi");
});
