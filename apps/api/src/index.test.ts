import { describe, it } from "vitest";

describe("@kinetiq/api", () => {
  it.todo("trả 200 kèm trạng thái dịch vụ ở GET /api/health");
  it.todo("đọc cổng từ KINETIQ_API_PORT, mặc định 3001 khi biến trống");
  it.todo("trả lỗi theo hợp đồng { error: { code, message, details } } khi đầu vào sai");
  it.todo("trả mã VALIDATION_FAILED kèm danh sách trường sai khi body không hợp lệ");
  it.todo("từ chối khởi động khi KINETIQ_API_PORT không phải số cổng hợp lệ");
});
