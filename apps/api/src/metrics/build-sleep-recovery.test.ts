import { describe, it } from "vitest";

describe("buildSleepScreen", () => {
  it.todo("điểm Giấc ngủ, nhu cầu, nợ ngủ lấy từ điểm đã lưu của ngày xem");
  it.todo("sleep.start trước nửa đêm là số âm (23:14 thành -46), sleep.end là 417 (06:57)");
  it.todo("mọi mã của màn đều có mặt; mã không có cột lưu như sleep.breathing_disruption là no_data");
  it.todo("hypnogram chưa từng có: unsupported; naps là danh sách rỗng");
  it.todo("phản hồi qua schema màn Giấc ngủ");
});

describe("buildRecoveryScreen", () => {
  it.todo("hrv.night_avg, hr.resting kèm baseline low/high từ mức nền cá nhân");
  it.todo("baselineBands có hrv, restingHr, respiration; null khi chưa đủ ngày");
  it.todo("alertHistory 90 ngày, mới nhất trước, kèm câu ghi chú");
  it.todo("abnormalHr có ngưỡng và sự kiện nhịp tim bất thường của ngày");
  it.todo("không có cảnh báo khi chỉ một đêm lệch khỏi mức nền");
});
