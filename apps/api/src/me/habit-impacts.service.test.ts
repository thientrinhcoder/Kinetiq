import { describe, it } from "vitest";

describe("HabitImpactsService.list", () => {
  it.todo("ngày tính là hôm nay giờ Việt Nam: 15/12/2026 23:30 (UTC+7) cho from 2026-09-17, to 2026-12-15");
  it.todo("chỉ đọc mục đang bật, chưa lưu trữ, không riêng tư, kiểu check, dose, quantity; mọi truy vấn lọc theo mã của phiên");
  it.todo("riêng tư: mục alcohol (is_private mặc định) không có trong kết quả; bật hiển thị lại thì có");
  it.todo("không có mục nào được xét thì trả items rỗng, không đọc nhật ký hay số đo");
  it.todo("createdOn là ngày lịch giờ Việt Nam của created_at: mục tạo 2026-11-30 17:30 UTC có createdOn 2026-12-01");
  it.todo("Hồi phục và Giấc ngủ lấy từ scores của D + 1, HRV từ daily_metrics.hrv_night_avg_ms của D + 1");
  it.todo("ngày có điểm hai phiên bản công thức thì lấy phiên bản hiện hành, không trộn");
  it.todo("điểm value null (ví dụ Hồi phục thiếu HRV) không thành mẫu");
  it.todo("cách ly: người A không thấy thói quen, entry hay điểm của B (chạy qua RLS và lọc theo session.user.id)");
  it.todo("lỗi: kết quả lệch HabitImpactListResponseSchema thì ném lỗi (500), không trả số sai");
});

describe("readHabitImpactInput", () => {
  it.todo("đọc nhật ký [today − 89, today] và sáng [today − 88, today + 1] trong cùng giao dịch của người gọi");
  it.todo("ngày tính theo KINETIQ_NOW khi không phải production, như lời khuyên theo khung giờ");
});
