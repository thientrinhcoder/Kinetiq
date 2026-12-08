import { describe, it } from "vitest";

describe("worker: fan-out của lịch đồng bộ", () => {
  it.todo("runScheduleTick mốc cố định 06:00 gửi một job sync-user mỗi người với slot '2026-12-09T06:00+07:00', runTrigger 'schedule'");
  it.todo("runScheduleTick mốc cố định dùng id = jobIdFromKey('sync-user', '<user>:<mốc>') qua sendSyncUser");
  it.todo("runScheduleTick nhịp morning lúc 06:45 chỉ gửi cho người tin 07:00, runTrigger 'morning', khoá có hậu tố ':morning'");
  it.todo("chạy lại cùng nhịp (job nhịp thử lại, worker khởi động lại) trả sent 0, skipped bằng số người, không thêm job");
  it.todo("đồng hồ giả đi từng phút cả ngày 2026-12-09 cho đúng 7 job mỗi người trong pgboss.job");
  it.todo("biên: không có người nào trong list_sync_targets thì không gửi job, sent 0");
  it.todo("biên: người bị khoá hoặc kết nối không active không có trong danh sách nên không có job");
  it.todo("lỗi: list_sync_targets lỗi thì ném lại để pg-boss thử lại job nhịp, không gửi job nào");
  it.todo("lỗi: gửi job lỗi giữa chừng thì ném lại; lần thử lại chỉ gửi phần còn thiếu nhờ id cố định");
});
