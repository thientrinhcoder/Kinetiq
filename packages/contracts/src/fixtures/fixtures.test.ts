import { describe, it } from "vitest";
// Import để mọi fixture được parse qua schema ngay khi chạy test.
import "./index.js";

describe("fixtures: dữ liệu mẫu ẩn danh", () => {
  it.todo("mỗi fixture được parse qua chính schema của nó khi import");
  it.todo("fixture màn Hôm nay dùng múi giờ Asia/Ho_Chi_Minh và giờ +07:00");
  it.todo("có fixture trạng thái đang học 5/14 ngày cho người mới kết nối");
  it.todo("có fixture Tạm tính 9/14 ngày và fixture cảnh báo hrv_low_streak 58 → 52 → 49 ms");
  it.todo("không chứa tên người thật hay mã thiết bị thật");
  it.todo("lỗi: import thất bại khi một fixture lệch schema");
  it.todo("có fixture danh mục chỉ số qua MetricCatalogResponseSchema, đủ mọi mã");
  it.todo("mỗi màn Chỉ số có fixture đầy đủ và không có dữ liệu; Giấc ngủ, Strain, Hồi phục, Stress có fixture đang học 5/14 ngày");
  it.todo("có fixture tài khoản chỉ có Cirqa: fitness.vo2max, mọi mã body.* nguồn Garmin và cycle.phase unsupported, mã Kinetiq tự tính vẫn no_data, đi bộ không có công suất");
  it.todo("mã unsupported của danh mục luôn là unsupported trong mọi fixture, không bao giờ có số");
  it.todo("Năng lượng theo test vector Spec §17.3; Căng thẳng có ca 'Thiếu dữ liệu đeo' phủ 48%");
  it.todo("xu hướng có ca 30 ngày có ngày trống, ca 90 ngày đang học, ca no_data, ca có lớp chu kỳ");
  it.todo("chi tiết hoạt động không chứa toạ độ, route luôn unsupported");
  it.todo("fixture Hôm nay có Năng lượng và Căng thẳng hôm qua; fixture Hôm nay cũ không có hai trường này vẫn parse");
});
