import { describe, it } from "vitest";

describe("check:garmin", () => {
  it.todo("mặc định trỏ máy chủ giả lập http://127.0.0.1:4639 khi không đặt GARMIN_PERSONAL_API_BASE_URL");
  it.todo("từ chối base URL không phải localhost khi thiếu cờ --real, thoát mã 2");
  it.todo("thiếu GARMIN_PERSONAL_API_KEY thì báo tiếng Việt và thoát mã 2");
  it.todo("key đúng: in Kiểm tra kết nối OK và danh sách payload rút gọn theo endpoint");
  it.todo("key sai: in LỖI INVALID_KEY kèm lời khắc phục, thoát mã 1");
  it.todo("--previously-active với key bị từ chối in KEY_EXPIRED");
  it.todo("429 in RATE_LIMITED kèm retryAfterSec");
  it.todo("ngày không có dữ liệu in gợi ý chọn ngày trong khoảng spike");
  it.todo("--extra-adapter nạp HealthSource từ module ngoài và --source chọn nguồn đó");
  it.todo("--extra-adapter trỏ module không export HealthSource thì báo lỗi, thoát mã 2");
  it.todo("không in key hay token ở bất kỳ dòng nào, kể cả khi lỗi");
});
