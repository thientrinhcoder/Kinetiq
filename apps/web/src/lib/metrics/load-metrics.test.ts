import { describe, it } from "vitest";

describe("loadMetricsScreen", () => {
  it.todo("chế độ mock trả fixture màn theo kịch bản và không đọc cookie");
  it.todo("chế độ mock với ngày khác 01/12/2026 trả ca không có dữ liệu mang đúng ngày được hỏi");
  it.todo("chế độ api gọi GET /api/metrics/sleep?date=2026-12-11 và chuyển tiếp header cookie của yêu cầu");
  it.todo("bỏ trống date thì không gửi tham số date (API hiểu là hôm nay giờ Việt Nam)");
  it.todo("không có cookie thì không đặt header cookie");
  it.todo("API trả 401 thì ném ApiClientError kind 'unauthorized'");
  it.todo("API trả 400 ngày sai dạng hoặc ngày tương lai thì ném ApiClientError kèm lời tiếng Việt của máy chủ");
  it.todo("phản hồi lệch hợp đồng (thiếu mã của màn) thì ném ApiClientError kind 'contract'");
});

describe("loadMetricTrend", () => {
  it.todo("chế độ api gọi GET /api/metrics/trend?metric=hrv.night_avg&range=30&end=2026-12-01");
  it.todo("chế độ mock trả trendHrv30Fixture cho hrv.night_avg 30 ngày");
  it.todo("chế độ mock với chỉ số không có fixture trả xu hướng no_data đúng mã và khoảng, không bịa số");
  it.todo("chỉ số không có xu hướng (sleep.bedtime_recommended) ném ApiClientError 400");
});

describe("loadMetricTrends", () => {
  it.todo("gọi song song mọi chỉ số và trả kết quả đúng thứ tự metrics");
  it.todo("một chỉ số lỗi thì phần tử đó là { ok: false, error }, các chỉ số khác vẫn có trend");
  it.todo("danh sách rỗng trả mảng rỗng, không gọi API");
  it.todo("chuyển cookie một lần cho cả nhóm, không đọc headers() cho từng chỉ số");
});
