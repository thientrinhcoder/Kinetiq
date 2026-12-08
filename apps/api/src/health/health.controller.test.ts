import { describe, it } from "vitest";

describe("health: GET /api/health", () => {
  it.todo("trả 200 với thân khớp HealthResponseSchema (status ok, service kinetiq-api)");
  it.todo("không cần đăng nhập: không cookie, không bearer vẫn trả 200");
  it.todo("version lấy từ package.json của @kinetiq/api");
  it.todo("biên: uptimeSec là số nguyên không âm ngay sau khi khởi động");
  it.todo("lỗi: GET /health (thiếu tiền tố /api) trả 404 với code NOT_FOUND");
});
