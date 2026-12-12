import { describe, it } from "vitest";

describe("metric-catalog: danh mục chỉ số", () => {
  describe("ca thường", () => {
    it.todo("mỗi mã có tên tiếng Việt, đơn vị (hoặc null), nguồn G/T/N, màn, mức hỗ trợ, định dạng và cờ xu hướng");
    it.todo("phủ các khoá chuẩn mục 3–9 của danh mục dữ liệu Garmin mà một màn E5 hiển thị, cộng Hồi phục, Giấc ngủ, Strain, tải 7/28, stress.self_*, energy.self_*");
    it.todo("hrv.night_avg là 'HRV đêm qua', đơn vị ms, định dạng ms, màn recovery, có xu hướng");
    it.todo("activity_day.steps là 'Bước chân', đơn vị bước, định dạng steps (hiển thị 8.432 bước)");
    it.todo("sleep.asleep có đơn vị phút, định dạng duration (432 phút hiển thị 7g12p)");
    it.todo("metricsForScreen('sleep') trả các mã màn Giấc ngủ theo thứ tự danh mục, không lẫn mã màn khác");
    it.todo("scalarMetricsForScreen bỏ mã định dạng series và list; seriesMetricsForScreen chỉ trả mã series");
    it.todo("trendMetricCodes chỉ gồm mã được hỗ trợ, định dạng số, có trend true");
    it.todo("metricCatalogItems trả đủ mọi mã, mỗi mã một lần, qua MetricCatalogResponseSchema");
    it.todo("isMetricCode nhận 'hr.resting', metricDefinition trả đúng mục danh mục");
    it.todo("chỉ strain.target, hrv.vendor_baseline, sleep.vendor_bedtime_window, circadian.optimal_window có range true");
    it.todo("thời lượng Căng thẳng stress.duration.* và stress.self_duration.* có đơn vị giây; mọi mã duration khác đơn vị phút");
    it.todo("sleep.score không có đơn vị % (khớp vòng điểm Giấc ngủ); các mã intensity_min định dạng duration (45p)");
  });
  describe("ca biên", () => {
    it.todo("mọi trường mục 11 (Training Readiness, Training Status, Acute Load, tỷ lệ tải, thời gian hồi phục, Endurance Score, Hill Score, dự đoán thành tích, thích nghi nhiệt và độ cao, nhiệt độ da, hypnogram, chuỗi stress theo giờ, mẫu thiết bị, pin) là unsupported");
    it.todo("mã unsupported không có xu hướng");
    it.todo("workout.route là unsupported; không có mã nào chứa lat, lon, location, gps hay toạ độ");
    it.todo("Body Battery của Garmin có nhãn '(Garmin)' để phân biệt với Năng lượng tự tính");
    it.todo("isMetricCode từ chối chuỗi rỗng, 'toString' và mã không có trong danh mục");
  });
  describe("ca lỗi", () => {
    it.todo("MetricDefinitionSchema từ chối trend true với định dạng label, series, list hoặc mã unsupported");
    it.todo("MetricCatalogResponseSchema từ chối danh sách có mã trùng");
    it.todo("MetricCodeSchema từ chối mã lạ, ví dụ 'workout.start_lat'");
    it.todo("IntradaySeriesSchema từ chối phút không tăng dần, phút trùng, phút ngoài −1440…2880 hoặc phút lẻ");
    it.todo("intradaySeriesSchema({ min: 0, max: 100 }) từ chối giá trị 100,1 và −0,1, nhận null");
    it.todo("MetricDefinitionSchema từ chối range true với định dạng label, series hoặc list");
  });
});
