import { describe, it } from "vitest";

describe("buildSleepScreen", () => {
  it.todo("điểm Giấc ngủ, nhu cầu, nợ ngủ lấy từ điểm đã lưu của ngày xem");
  it.todo("sleep.start trước nửa đêm là số âm (23:14 thành -46), sleep.end là 417 (06:57)");
  it.todo("mọi mã của màn đều có mặt; mã không có cột lưu như sleep.breathing_disruption là no_data");
  it.todo("hypnogram chưa từng có: unsupported");
  it.todo("naps dựng từ day_series nap của ngày: mỗi cặp [phút đầu, phút cuối] thành startAt, endAt (giờ VN), durationMin, source null");
  it.todo("naps sắp theo giờ bắt đầu; cặp hỏng (cuối không sau đầu, không phải số) bị bỏ");
  it.todo("ngày không có day_series nap: naps là danh sách rỗng");
  it.todo("giấc qua nửa đêm 23:50 đến 00:20 là [1430, 1460], endAt rơi sang ngày sau");
  it.todo("nap.total lấy sleeps.nap_seconds khi ngày có giấc ngủ chính (3840 giây thành 64p)");
  it.todo("nap.total lấy daily_metrics.nap_seconds khi ngày chỉ có ngủ trưa, không có giấc ngủ chính");
  it.todo("nap.total no_data khi ngày không ngủ trưa mà người dùng từng có; unsupported khi chưa từng có ở cả hai bảng");
  it.todo("phản hồi qua schema màn Giấc ngủ");
});

describe("buildRecoveryScreen", () => {
  it.todo("hrv.night_avg, hr.resting kèm baseline low/high từ mức nền cá nhân");
  it.todo("baselineBands có hrv, restingHr, respiration; null khi chưa đủ ngày");
  it.todo("alertHistory 90 ngày, mới nhất trước, kèm câu ghi chú");
  it.todo("abnormalHr có ngưỡng và sự kiện nhịp tim bất thường của ngày");
  it.todo("không có cảnh báo khi chỉ một đêm lệch khỏi mức nền");
});
