import { describe, it } from "vitest";

describe("metrics: giá trị chỉ số", () => {
  it.todo("MetricValue ok có số ở value, nền { mean, sd } tuỳ chọn");
  it.todo("MetricValue định dạng label ok cần text, ví dụ hrv.vendor_status 'BALANCED'");
  it.todo("MetricValue khung giờ ok chỉ có range, ví dụ sleep.vendor_bedtime_window 22:00–23:00 là { low: 1320, high: 1380 }");
  it.todo("biên: value 0 với status ok được nhận (sleep.unmeasurable 0 phút)");
  it.todo("lỗi: no_data hoặc unsupported mà value khác null, kể cả 0, bị từ chối");
  it.todo("lỗi: mã unsupported của danh mục (recovery.skin_temp) mà status ok hoặc no_data bị từ chối");
  it.todo("lỗi: ok mà không có value, range hay text bị từ chối; range low lớn hơn high bị từ chối");
  it.todo("lỗi: mã định dạng series hoặc list đặt trong MetricValue bị từ chối");
  it.todo("MetricSeries ok có điểm; no_data và unsupported có points rỗng; mã không phải series bị từ chối");
});

describe("metrics: phản hồi theo màn", () => {
  it.todo("sáu màn sleep, strain, recovery, stress, fitness, body đều qua schema của mình và MetricScreenResponseSchema theo screen");
  it.todo("metrics chứa đúng một lần mọi mã giá trị đơn của màn, series chứa đúng mọi mã chuỗi của màn");
  it.todo("màn Giấc ngủ có naps sắp theo giờ bắt đầu; hypnogram luôn unsupported");
  it.todo("màn Strain có hoạt động sắp theo startAt và năm vùng nhịp tim theo thứ tự 1–5 hoặc null");
  it.todo("màn Hồi phục có cảnh báo lệch nền dùng RecommendationAlert và mốc nhịp tim cao bất thường");
  it.todo("màn Stress có stressDay, energyDay (hoặc null) và sự kiện Body Battery sắp theo startAt");
  it.todo("màn Thể lực có năm mốc vùng tăng dần hoặc null; tài khoản chỉ Cirqa có fitness.vo2max no_data");
  it.todo("biên: màn không có dữ liệu vẫn đủ mọi mã, tất cả no_data hoặc unsupported, updatedAt có thể null");
  it.todo("biên: đang học 5/14 ngày, calibration learning, điểm no_data, không có nền");
  it.todo("lỗi: thiếu một mã, trùng mã hoặc lẫn mã màn khác bị từ chối kèm danh sách mã");
  it.todo("lỗi: screen không khớp schema, date sai dạng YYYY-MM-DD, updatedAt thiếu độ lệch múi giờ bị từ chối");
  it.todo("MetricScreenQuerySchema nhận date bỏ trống hoặc YYYY-MM-DD, từ chối '01/12/2026'");
});

describe("metrics: xu hướng", () => {
  it.todo("TrendResponse có đúng range ngày liên tiếp kết thúc ở end, ngày thiếu là null");
  it.todo("TrendResponse có dải nền { mean, sd } hoặc null khi đang học; cycle chỉ có khi tài khoản có dữ liệu chu kỳ");
  it.todo("TrendQuerySchema ép range '30' thành 30, end bỏ trống được");
  it.todo("biên: range 7 và 90; ngày cuối tháng và năm nhuận vẫn liên tiếp; cửa sổ toàn null là no_data, baseline null");
  it.todo("lỗi: range 14, số ngày khác range, ngày lặp hoặc không kết thúc ở end bị từ chối");
  it.todo("lỗi: status ok mà mọi ngày null, hoặc no_data mà có số hay có nền, bị từ chối");
  it.todo("lỗi: TrendQuery với mã không có xu hướng (zones.method, recovery.skin_temp) bị từ chối");
  it.todo("lỗi: cycle có start sau end hoặc giai đoạn lạ bị từ chối");
});
