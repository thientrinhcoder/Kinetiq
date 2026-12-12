import { describe, it } from "vitest";

describe("metric-builders: chuẩn hoá chuỗi trong ngày", () => {
  it.todo("đổi mili giây từ epoch sang phút từ 00:00 giờ Việt Nam của ngày đang xem, làm tròn tới phút gần nhất");
  it.todo("đổi thời điểm ISO có giây (readingTimeGMT 16:55:15Z) thành phút 1435 của ngày 01/12/2026");
  it.todo("đơn vị epoch_s và minute; −0,4 phút làm tròn thành 0, không phải −0");
  it.todo("mốc trùng sau làm tròn giữ điểm sau (mốc gốc muộn hơn, cùng mốc thì điểm đứng sau)");
  it.todo("sắp phút tăng dần khi nguồn sai thứ tự (Body Battery ngày 27/10/2026)");
  it.todo("biên: giữ null là khoảng trống; phút −1440 và 2880 được giữ");
  it.todo("bỏ giá trị NaN, Infinity, chuỗi '70', mốc không đọc được và điểm ngoài −1440…2880");
  it.todo("kết quả luôn qua IntradaySeriesSchema");
  it.todo("lỗi: date sai dạng ('01/12/2026') ném RangeError");
});

describe("metric-builders: dựng metrics và series của màn", () => {
  it.todo("buildScreenMetrics trả đủ mã giá trị đơn của màn theo thứ tự danh mục, mỗi mã một lần, bỏ mã màn khác");
  it.todo("số hữu hạn là ok; vắng, null, NaN, Infinity là no_data");
  it.todo("mã unsupported của danh mục luôn unsupported kể cả khi có số; mã supported ép unsupported được giữ");
  it.todo("label: text cắt khoảng trắng; rỗng thành no_data");
  it.todo("mã dạng khoảng: range hỏng (low > high, NaN) thành no_data; mã số khác bỏ range hỏng, giữ value");
  it.todo("nền hỏng (low > mean, NaN) bị bỏ, giá trị vẫn ok");
  it.todo("mọi phần tử luôn qua MetricValueSchema; màn Stress dựng từ toàn NaN vẫn qua schema");
  it.todo("buildScreenSeries: chuỗi hợp lệ có điểm có giá trị là ok");
  it.todo("buildScreenSeries: chuỗi vắng, rỗng, toàn null hoặc chưa chuẩn hoá (phút trùng, phút lẻ) là no_data, points rỗng");
  it.todo("buildScreenSeries: mã unsupported của danh mục (stress.vendor_series) luôn unsupported");
});
