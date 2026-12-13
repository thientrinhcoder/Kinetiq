import { describe, it } from "vitest";

describe("GET /api/activities/:id", () => {
  it.todo("hoạt động của chính người gọi trả 200 và qua ActivityDetailSchema");
  it.todo("lỗi: mã không tồn tại trả 404 NOT_FOUND 'Không tìm thấy hoạt động này.'");
  it.todo("lỗi: mã hoạt động của người khác trả cùng 404, không lộ việc mã tồn tại");
  it.todo("lỗi: mã sai dạng (ký tự lạ, dài hơn 100) trả 404 mà không truy vấn database");
  it.todo("khách chưa đăng nhập nhận 401");
});
