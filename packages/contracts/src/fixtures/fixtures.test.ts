import { describe, it } from "vitest";
// Import để mọi fixture được parse qua schema ngay khi chạy test.
import "./index.js";

describe("fixtures: dữ liệu mẫu ẩn danh", () => {
  it.todo("mỗi fixture được parse qua chính schema của nó khi import");
  it.todo("fixture màn Hôm nay dùng múi giờ Asia/Ho_Chi_Minh và giờ +07:00");
  it.todo("có fixture trạng thái đang học 5/14 ngày cho người mới kết nối");
  it.todo("không chứa tên người thật hay mã thiết bị thật");
  it.todo("lỗi: import thất bại khi một fixture lệch schema");
});
