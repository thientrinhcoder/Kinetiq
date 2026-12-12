import { describe, it } from "vitest";

describe("GET /api/metrics/catalog", () => {
  it.todo("trả 196 mã cùng tên, đơn vị, nguồn, mức hỗ trợ; khách chưa đăng nhập nhận 401");
});

describe("GET /api/metrics/:screen", () => {
  it.todo("mỗi màn trả 200 và qua schema của màn; mọi mã của màn có mặt kèm status");
  it.todo("người dùng B không đọc được số của A dù truyền ngày A có dữ liệu");
  it.todo("phiên mật khẩu tạm hoặc thành viên chưa có passkey bị chặn như route dữ liệu khác");
});

describe("GET /api/metrics/trend", () => {
  it.todo("trả TrendResponse của chính người gọi; query lỗi trả 400 tiếng Việt");
  it.todo("route trend không bị nhận nhầm là tên màn");
});

describe("MetricsService", () => {
  it.todo("khởi động lỗi nếu có mã trend chưa có nguồn");
  it.todo("mọi đọc chạy trong UserContextService.run của phiên");
});
