import { describe, it } from "vitest";

describe("RecommendationCard", () => {
  it.todo("mỗi driver (illness, hrv_low_streak, rhr_high_streak, resp_high, strain_streak, recovery_red, recovery_yellow, recovery_green_high_load, recovery_green, none) dựng được với headline và items đúng thứ tự API");
  it.todo("badge theo dải điểm Hồi phục đã làm tròn: 'Hồi phục tốt', 'Hồi phục vừa', 'Cần nghỉ ngơi'");
  it.todo("giai đoạn học nền → badge 'Đang học 5/14 ngày' và mô tả 'còn 9 đêm nữa'");
  it.todo("insufficient_data ngoài giai đoạn học → badge 'Chưa có Hồi phục' và mô tả thiếu HRV");
  it.todo("tạm tính → như đầy đủ, không chip");
  it.todo("alert có baseline và không có baseline; khối cảnh báo không có role='alert' và đứng trước hàng đầu thẻ");
  it.todo("dòng Strain mục tiêu: '13,5–16,5', 'Strain tối đa 10,0', ẩn khi targetStrain null; chữ đọc 'từ 13,5 đến 16,5'");
  it.todo("mỗi dòng có chữ ẩn tên nhóm và biểu tượng đúng kind: Dumbbell, BatteryCharging, BedDouble, Utensils");
  it.todo("heading tuỳ biến: 'Khuyến nghị hôm qua', 'Khuyến nghị ngày 09/12'");
});
