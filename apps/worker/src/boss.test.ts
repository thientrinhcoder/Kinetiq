import { describe, it } from "vitest";

describe("worker: createBoss", () => {
  it.todo("tạo PgBoss trên schema pgboss với migrate và createSchema tắt, reindex tắt, lượt cron 10 giây");
  it.todo("overrides ghi đè mặc định, ví dụ { migrate: true, createSchema: true } cho queue:migrate");
  it.todo("biên: overrides không đổi được connectionString đã truyền vào");
  it.todo("lỗi: chuỗi kết nối rỗng hoặc chỉ có khoảng trắng thì ném 'Thiếu chuỗi kết nối cơ sở dữ liệu cho pg-boss'");
});

describe("worker: transactionExecutor", () => {
  it.todo("câu 'insert … values ($1, $2::jsonb)' chạy trên transaction với đúng hai tham số bind, trả { rows }");
  it.todo("cùng tham số $1 xuất hiện hai lần được bind hai lần cùng giá trị");
  it.todo("giá trị mảng được bind thành một tham số, không bị tách thành danh sách");
  it.todo("job gửi qua transactionExecutor không thấy được từ kết nối khác trước khi commit; transaction huỷ thì job không có");
  it.todo("lỗi: câu có $3 mà chỉ có hai giá trị thì ném lỗi tiếng Việt, không chạy câu lệnh");
});
