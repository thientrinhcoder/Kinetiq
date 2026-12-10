import { describe, it } from "vitest";

describe("assertDateRange", () => {
  it.todo("10/11/2026–12/11/2026 hợp lệ");
  it.todo("from bằng to (một ngày) hợp lệ");
  it.todo("from sau to: RangeError 'Ngày bắt đầu phải không sau ngày kết thúc.'");
  it.todo("ngày không có thật như 2026-02-30 hoặc sai hình thức 10/11/2026: RangeError");
  it.todo("31 ngày với giới hạn mặc định 30: RangeError; đúng 30 ngày hợp lệ");
});
