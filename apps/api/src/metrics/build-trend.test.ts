import { describe, it } from "vitest";

describe("nguồn xu hướng", () => {
  it.todo("trendCodesWithoutSource trả rỗng: mọi mã trend của danh mục đều có nguồn");
  it.todo("mã điểm đọc phiên bản công thức hiện hành, không có thì phiên bản mới nhất");
});

describe("cycleRanges", () => {
  it.todo("gộp ngày liền nhau cùng giai đoạn thành một khoảng");
  it.todo("ngày bị đứt quãng tách thành hai khoảng dù cùng giai đoạn");
});

describe("buildTrend", () => {
  it.todo("range 7, 30, 90 trả đúng 7, 30, 90 điểm, cũ trước, kết thúc ở end");
  it.todo("ngày thiếu dữ liệu có value null, không bị bỏ và không là 0");
  it.todo("hrv.night_avg, hr.resting, sleep.resp_avg kèm baseline low/high; mã khác baseline null");
  it.todo("stress.self_avg kèm baseline từ nền Căng thẳng 28 ngày trước end; nền còn learning thì baseline null");
  it.todo("load.acwr null cho các ngày trước ngày thứ 28 có dữ liệu");
  it.todo("mã Garmin chưa từng có (VO2 max của tài khoản Cirqa): status unsupported");
  it.todo("mã có lịch sử nhưng khoảng trống: status no_data");
  it.todo("có cycle_days: thêm lớp cycle; không có thì bỏ trường cycle");
  it.todo("nap.total mỗi ngày lấy sleeps.nap_seconds trước, không có thì daily_metrics.nap_seconds (đổi sang phút)");
  it.todo("nap.total chưa từng có ở sleeps lẫn daily_metrics: unsupported; có lịch sử mà khoảng trống: no_data");
});
