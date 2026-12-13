import { describe, it } from "vitest";

describe("TrendChart", () => {
  it.todo("thứ tự trạng thái: không hỗ trợ (danh mục hoặc status) trước lỗi, lỗi trước đang tải, đang tải khi trend null");
  it.todo("mọi trạng thái cao bằng nhau: thân dưới tiêu đề 264 (284 khi có dải chu kỳ)");
  it.todo("headingLevel={2} đổi tiêu đề thẻ sang h2 ở mọi trạng thái; mặc định h3");
  it.todo("readoutDefault='latest' mở dòng đọc số ở ngày gần nhất có số khi ngày cuối khoảng là null; 'end' (mặc định) giữ ngày cuối và hiện —");
  it.todo("dòng đọc số Căng thẳng tự tính và Năng lượng có chip dải (Thấp, Đang cạn) cùng màu với cột; mã khác không có chip");
  it.todo("today khác trend.end thì dòng phụ ghi thứ, ngày thay cho 'Hôm nay'");
});

describe("DayCurve", () => {
  it.todo("headingLevel={2} đổi tiêu đề sang h2 ở mọi trạng thái");
  it.todo("không truyền nowMinute hoặc date khác today: không vẽ đường Bây giờ, không tự thêm Không đo");
  it.todo("hôm nay: mẫu sau nowMinute không vẽ, dải trạng thái dừng ở nowMinute");
  it.todo("Năng lượng đang hiệu chỉnh daysCollected 1 hiện chip 'Đang hiệu chỉnh (2/3 ngày)'");
  it.todo("chuỗi Garmin hr.series hiện 'thấp nhất–cao nhất nhịp/phút', không hiện —");
  it.todo("ngày trống: không vẽ gạch và nhãn trong vùng vẽ, câu 'Chưa có dữ liệu hôm nay' đọc được");
});

describe("MiniRing", () => {
  it.todo("kind='energy' tô cung theo dải energy-*, nhãn dải chữ (Đang cạn), câu đọc 'Năng lượng 29, mức Đang cạn.'");
  it.todo("kind='energy' đang hiệu chỉnh thêm chip, vòng vẫn vẽ; value null hiện — và câu 'chưa có dữ liệu'");
  it.todo("kind='stress' đang học thêm chip 'Đang học cơ thể bạn (4/14 ngày)'");
  it.todo("SVG vòng có aria-hidden; có href thì cả thẻ là liên kết cao ≥ 88");
});

describe("StageBars và HrZoneBars", () => {
  it.todo("StageBars tính tỷ lệ từ sleep.stage_pct.*, thiếu thì từ sleep.asleep; Thức không có tỷ lệ");
  it.todo("StageBars một giai đoạn no_data: cột không thanh, số —, data-state partial");
  it.todo("zoneBpmRange([110,129,147,160,170], 2) là '129–146 nhịp/phút'; vùng 5 là 'Từ 170 nhịp/phút'; mốc thiếu trả null");
  it.todo("HrZoneBars công suất: dòng phụ là phần trăm thời gian, không có khoảng nhịp");
});
