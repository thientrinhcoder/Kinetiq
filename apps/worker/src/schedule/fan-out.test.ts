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

describe("worker: nhánh tổng kết tuần của nhịp mỗi phút", () => {
  it.todo("nhịp morning ngày khác Chủ nhật trả weekly { due: [], sent: 0 } và không đọc DB");
  it.todo("nhịp mốc cố định trả weekly null, không gửi job weekly-summary");
  it.todo("Chủ nhật 21:00 gửi một job weekly-summary id = jobIdFromKey('weekly-summary', '<user>:2026-12-07:weekly')");
  it.todo("Chủ nhật 21:01 khi job 21:00 chưa xong: gửi lại trả null, sent 0, không có job trùng");
  it.todo("Chủ nhật 21:05 khi đã có dòng weekly_summaries: không gửi");
  it.todo("lỗi đọc trạng thái hay gửi job của một người: log tên và mã lỗi (không message), vòng vẫn chạy cho người sau, người lỗi được thử lại ở nhịp sau");
  it.todo("lỗi đọc list_sync_targets: ném lại để pg-boss thử lại job nhịp");
  it.todo("người đã có tổng kết hay đã gửi job: các nhịp sau trong cùng Chủ nhật không mở transaction cho người đó");
  it.todo("người chưa tới giờ: giờ đặt đọc lại sau 10 phút, các nhịp giữa dùng giờ đã nhớ");
  it.todo("sang tuần mới: bộ nhớ của tuần cũ bị xoá");
});
