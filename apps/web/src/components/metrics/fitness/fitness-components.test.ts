import { describe, it } from "vitest";

describe("FitnessBody", () => {
  it.todo("đầy đủ: VO2 max '48,6 ml/kg/phút' lần đo gần nhất, tuổi thể lực '34 tuổi', năm vùng, năm dòng không hỗ trợ");
  it.todo("tài khoản chỉ Cirqa: VO2 max là khối 'Thiết bị không hỗ trợ' kèm 'chưa từng có VO2 max', không gọi xu hướng fitness.vo2max");
  it.todo("tài khoản chỉ Cirqa: tuổi thể lực '38 tuổi' và vùng nhịp tim vẫn hiện bình thường");
  it.todo("VO2 max no_data (đã từng có): thẻ xu hướng trống 'Chưa có dữ liệu trong 30 ngày', bộ chọn vẫn bấm được");
  it.todo("API 401 hiện hết phiên, lỗi khác hiện 'Không tải được dữ liệu'");
  it.todo("đúng một h1 'Thể lực'; bốn khối là h2");
});

describe("FitnessZones", () => {
  it.todo("hiện cách tính 'Theo ngưỡng lactate' và ba mốc 184, 54, 166 nhịp/phút");
  it.todo("zones.lthr no_data bỏ dòng Ngưỡng lactate; zones.method no_data bỏ dòng cách tính");
  it.todo("hrZoneFloors null: 'Chưa có vùng nhịp tim' + 'Đồng bộ Garmin để lấy vùng nhịp tim từ cài đặt đồng hồ.'");
  it.todo("hàng vùng không bấm được, không vẽ thanh, tên vùng là chữ");
});

describe("FitnessAgeComponents", () => {
  it.todo("fitnessAgeComponents null thì bỏ cả lưới");
});

describe("UnsupportedCard", () => {
  it.todo("mỗi mã một dòng 'Thiết bị không hỗ trợ' theo thứ tự danh mục, luôn hiện như nhau ở mọi tài khoản và mọi ngày");
  it.todo("câu cuối 'Gói Garmin Personal không trả các chỉ số này.'");
});

describe("NeverHadBlock", () => {
  it.todo("cao bằng thẻ xu hướng đầy đủ, biểu tượng CircleSlash, chữ 'Thiết bị không hỗ trợ' và lời giải thích");
});

describe("RangeScopeSection", () => {
  it.todo("một bộ chọn khoảng dính cho cả màn; đổi khoảng bằng router.replace, mọi biểu đồ cùng aria-busy");
});

describe("MetricTrendCard", () => {
  it.todo("xu hướng lỗi chỉ làm thẻ đó hiện lỗi cùng chiều cao");
  it.todo("chú giải thêm chỉ hiện khi mã đó có số, không ghi 0");
});
