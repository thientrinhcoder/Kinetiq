import { describe, it } from "vitest";

describe("SyncQueueService", () => {
  it.todo("lần gửi đầu khởi động pg-boss với schedule false, supervise false, schema pgboss, application_name kinetiq-api");
  it.todo("sendManual gửi job sync-user trigger manual, priority 10 (MANUAL_SYNC_PRIORITY), payload có userId, source, runId");
  it.todo("các lần gửi sau dùng lại boss đã khởi động, không tạo kết nối mới");
  it.todo("biên: hai lần gửi đồng thời lúc chưa khởi động chỉ khởi động boss một lần");
  it.todo("lỗi: khởi động lỗi (chưa chạy queue:migrate) thì ném lỗi và lần gửi sau thử khởi động lại");
  it.todo("lỗi: send trả null thì ném lỗi để API xoá dòng sync_runs và trả 500");
  it.todo("tắt app thì dừng boss nếu đã khởi động; chưa khởi động thì không làm gì");
});
