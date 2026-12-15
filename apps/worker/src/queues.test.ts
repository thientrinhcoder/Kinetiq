import { describe, it } from "vitest";

describe("worker: hàng đợi pg-boss", () => {
  it.todo("QUEUES gồm đúng sync-user, recompute-scores, sync-schedule và history-backfill");
  it.todo("sync-schedule: policy standard, thử lại 2 lần cách 10 giây, hết hạn 120 giây, giữ 1 ngày");
  it.todo("SyncUserJob theo lịch mang runTrigger 'schedule' hoặc 'morning' khớp sync_runs.trigger");
  it.todo("sync-user: policy standard, thử lại 3 lần, lùi luỹ thừa từ 60 giây, trần 1800 giây, hết hạn 900 giây");
  it.todo("recompute-scores: policy short, thử lại 3 lần, lùi luỹ thừa từ 30 giây, hết hạn 300 giây");
  it.todo("ensureQueues tạo hàng đợi còn thiếu và trả tên vừa tạo; chạy lần hai trả mảng rỗng");
  it.todo("ensureQueues cập nhật tuỳ chọn thử lại cho hàng đợi đã có mà không tạo lại");
  it.todo("lỗi: assertQueuesExist thiếu hàng đợi thì ném lỗi chỉ lệnh queue:migrate");
  it.todo("sendSyncUser theo lịch gửi id = jobIdFromKey('sync-user', '<user>:<mốc>') và singletonKey '<user>:<mốc>'");
  it.todo("sendSyncUser theo lịch gửi lần hai cùng người và mốc trả null (kể cả sau khi worker khởi động lại)");
  it.todo("sendSyncUser thủ công gửi priority 10, id ngẫu nhiên, không chống trùng theo mốc");
  it.todo("sendSyncUser thủ công giữ runId trong payload để handler cập nhật đúng dòng sync_runs");
  it.todo("lỗi: sendSyncUser theo lịch thiếu slot thì ném lỗi, không gửi job");
  it.todo("sendSyncUserRetry gửi sau đúng delaySec giây với id = jobIdFromKey('sync-user', '<id job đầu>:429:<lần>')");
  it.todo("sendSyncUserRetry gửi lần hai cùng id job đầu và cùng lần trả null, không sinh job trùng");
  it.todo("sendSyncUserRetry giữ runId, trigger, runTrigger, slot của job gốc trong payload");
  it.todo("sendSyncUserRetry của job thủ công giữ priority 10; job theo lịch không đặt priority");
  it.todo("sendRecomputeScores gửi { userId, dates } với id = jobIdFromKey('recompute-scores', '<user>:<run>') và singletonKey '<user>:<run>'");
  it.todo("sendRecomputeScores gửi lần hai cùng người và cùng lần chạy trả null, không sinh job trùng");
  it.todo("sendRecomputeScores của hai lần chạy khác nhau cùng người khi job đầu còn chờ: cả hai job đều được tạo (không mất ngày)");
  it.todo("sendRecomputeScores truyền tuỳ chọn db để job được ghi trong transaction của code gọi");
  it.todo("lỗi: sendRecomputeScores với dates rỗng hoặc ngày sai dạng ném lỗi, không gửi job");
  it.todo("recomputeScoresKey: userId hoặc runId rỗng thì ném lỗi");
  it.todo("assertRecomputeScoresJob nhận { userId, dates: ['2026-11-10'] }; từ chối thiếu userId, dates không phải mảng, dates rỗng, ngày '2026-11-1'");
});

describe("worker: hàng đợi history-backfill", () => {
  it.todo("history-backfill: policy standard, thử lại 5 lần, lùi luỹ thừa từ 60 giây, hết hạn 3600 giây, heartbeat 30 giây");
  it.todo("historyBackfillKey cho '<user>:garmin:backfill'; lỗi: userId hoặc nguồn rỗng thì ném lỗi");
  it.todo("enqueueHistoryBackfill lần đầu gửi id = jobIdFromKey('history-backfill', '<user>:garmin:backfill'), trả created");
  it.todo("enqueueHistoryBackfill lần hai khi job đang chờ, đang chạy hoặc đã xong trả exists, không tạo job thứ hai");
  it.todo("enqueueHistoryBackfill khi job cùng id đã failed (hết lượt thử) thì retry đúng job đó, trả retried");
  it.todo("biên: hai người khác nhau cho hai id khác nhau");
});

describe("worker: hàng đợi recompute-history", () => {
  it.todo("recompute-history: policy standard, thử lại 5 lần, lùi luỹ thừa từ 30 giây trần 600 giây, hết hạn 1800 giây, heartbeat 30 giây");
  it.todo("recomputeHistoryKey cho '<user>:1.1.0:2026-10-17:2026-11-14'; hai lô khác ngày đầu cho hai khoá khác nhau");
  it.todo("sendRecomputeHistory gửi id = jobIdFromKey('recompute-history', khoá lô) và payload { userId, algoVersion, cursorDate, toDate }");
  it.todo("sendRecomputeHistory gửi lần hai cùng lô trả null, không sinh job thứ hai (handler chạy lại sau khi worker chết)");
  it.todo("biên: cùng người và cùng lô nhưng khác algoVersion cho hai id khác nhau");
  it.todo("lỗi: assertRecomputeHistoryJob từ chối thiếu userId, algoVersion '1.1', cursorDate '2026-02-30', toDate không phải chuỗi");
  it.todo("lỗi: assertRecomputeHistoryJob từ chối cursorDate sau toDate");
});

describe("recompute-derived", () => {
  it.todo("QUEUE_OPTIONS có recompute-derived policy standard để job chờ của cùng người không bị bỏ");
  it.todo("assertRecomputeDerivedJob nhận userId và ít nhất một ngày YYYY-MM-DD có thật; sai thì ném TypeError tiếng Việt");
  it.todo("sendRecomputeDerived dùng id cố định từ <user>:<id job recompute-scores>: gửi lại trả null");
});

