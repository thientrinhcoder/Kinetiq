import { describe, it } from "vitest";

describe("worker: người thử của lịch và tham số dòng lệnh", () => {
  it.todo("seedScheduleTestUsers tạo schedule-test-0630 (tin 06:30) và schedule-test-0700 (tin 07:00) có kết nối garmin active");
  it.todo("seedScheduleTestUsers ghi notification_prefs và source_connections trong withUserContext của chính người đó");
  it.todo("seedScheduleTestUsers chạy lại không lỗi, đưa morning_time về 06:30 / 07:00 nếu đã bị đổi");
  it.todo("key giả được mã hoá AES-256-GCM với AAD '<user>:garmin', không lưu bản rõ");
  it.todo("lỗi: thiếu KINETIQ_ENCRYPTION_KEY thì ném lỗi trước khi ghi dòng nào");
  it.todo("parseScheduleArgs nhận '--date 2026-12-09', '--date=2026-12-09' và bỏ qua '--' do pnpm chuyển tiếp");
  it.todo("parseScheduleArgs không có --date thì lấy ngày mai giờ Việt Nam; '--no-seed' tắt tạo người thử");
  it.todo("lỗi: '--date' thiếu giá trị hoặc tham số lạ thì ném lỗi tiếng Việt");
});
