import { describe, it } from "vitest";

describe("PgBossHistoryBackfillQueue", () => {
  it.todo("tạo PgBoss lúc gửi lần đầu với schedule false, supervise false bằng KINETIQ_DATABASE_URL (kinetiq_app), dùng lại cho các lần sau");
  it.todo("enqueue gọi enqueueHistoryBackfill: trả created, exists hoặc retried");
  it.todo("đóng PgBoss khi module dừng; chưa gửi lần nào thì không mở kết nối");
  it.todo("lỗi: start thất bại (schema pgboss chưa có) thì ném lỗi, lần gửi sau thử start lại");
});
