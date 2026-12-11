import { describe, it } from "vitest";

describe("roundScores", () => {
  it.todo("Hồi phục 72,4 trả 72 dải green; 66,5 trả 67 dải green; 33,5 trả 34 dải yellow");
  it.todo("Giấc ngủ 84,6 trả 85; Strain 12,449 trả 12,4 và 12,45 trả 12,5");
  it.todo("điểm null giữ null, dải null; cờ lý do được chép từ components.flags");
  it.todo("biên: Hồi phục 99 và 1, Strain 0 và 21 hợp lệ với hợp đồng");
});

describe("buildTodaySummary", () => {
  it.todo("ngày thường 90 ngày dữ liệu: ba điểm, khuyến nghị ready, bốn ô, hoạt động, updatedAt; khớp TodayResponseSchema");
  it.todo("ngày đang học (5 ngày dữ liệu): ba điểm có thể null, calibration learning 5/14, khuyến nghị insufficient_data");
  it.todo("ngày tạm tính (9 ngày dữ liệu): calibration provisional 9/14");
  it.todo("ngày có cảnh báo HRV thấp 3 ngày liên tiếp: facts.alerts có hrv_low_streak, driver hrv_low_streak");
  it.todo("ngày không có hoạt động: activities rỗng, khuyến nghị vẫn tính được");
  it.todo("ngày chưa có dòng điểm nào: ba điểm null, algoVersion là phiên bản hiện hành, không ném lỗi");
  it.todo("chỉ có điểm phiên bản cũ 1.0.0: đọc 1.0.0 và algoVersion '1.0.0'");
  it.todo("updatedAt là finishedAt của lần đồng bộ thành công gần nhất; lần failed hoặc running không tính");
  it.todo("chưa đồng bộ lần nào: updatedAt là thời điểm tạo dòng daily_metrics hoặc sleeps mới nhất");
  it.todo("biên: chưa có dữ liệu nào và chưa đồng bộ: updatedAt là thời điểm gọi");
  it.todo("lỗi: dòng scores lệch hợp đồng làm hàm ném lỗi, không trả điểm sai");
  it.todo("cùng dữ liệu hai lần gọi trả cùng khuyến nghị");
  it.todo("môn tập nhiều nhất 28 ngày: hòa số buổi thì chọn môn có tổng thời lượng dài hơn, hòa nữa thì theo tên");
});
