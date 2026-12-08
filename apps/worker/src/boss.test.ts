import { describe, it } from "vitest";

describe("worker: createBoss", () => {
  it.todo("tạo PgBoss trên schema pgboss với migrate và createSchema tắt, reindex tắt, lượt cron 10 giây");
  it.todo("overrides ghi đè mặc định, ví dụ { migrate: true, createSchema: true } cho queue:migrate");
  it.todo("biên: overrides không đổi được connectionString đã truyền vào");
  it.todo("lỗi: chuỗi kết nối rỗng hoặc chỉ có khoảng trắng thì ném 'Thiếu chuỗi kết nối cơ sở dữ liệu cho pg-boss'");
});
