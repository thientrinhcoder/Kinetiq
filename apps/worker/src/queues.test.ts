import { describe, it } from "vitest";

describe("worker: hàng đợi pg-boss", () => {
  it.todo("QUEUES gồm đúng sync-user, recompute-scores, sync-schedule và history-backfill");
  it.todo("sync-schedule: policy standard, thử lại 2 lần cách 10 giây, hết hạn 120 giây, giữ 1 ngày");
  it.todo("SyncUserJob theo lịch mang runTrigger 'schedule' hoặc 'morning' khớp sync_runs.trigger");
  it.todo("sync-user: policy standard, thử lại 3 lần, lùi luỹ thừa từ 60 giây, trần 1800 giây, hết hạn 900 giây");
  it.todo("recompute-scores: policy short để mỗi <user>:<ngày> chỉ một job đang chờ");
  it.todo("ensureQueues tạo hàng đợi còn thiếu và trả tên vừa tạo; chạy lần hai trả mảng rỗng");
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
  it.todo("sendRecomputeScores gửi singletonKey '<user>:<ngày>'; job thứ hai khi job đầu còn chờ trả null");
});

describe("worker: hàng đợi history-backfill", () => {
  it.todo("history-backfill: policy standard, thử lại 5 lần, lùi luỹ thừa từ 60 giây, hết hạn 3600 giây, heartbeat 30 giây");
  it.todo("historyBackfillKey cho '<user>:garmin:backfill'; lỗi: userId hoặc nguồn rỗng thì ném lỗi");
  it.todo("enqueueHistoryBackfill lần đầu gửi id = jobIdFromKey('history-backfill', '<user>:garmin:backfill'), trả created");
  it.todo("enqueueHistoryBackfill lần hai khi job đang chờ, đang chạy hoặc đã xong trả exists, không tạo job thứ hai");
  it.todo("enqueueHistoryBackfill khi job cùng id đã failed (hết lượt thử) thì retry đúng job đó, trả retried");
  it.todo("biên: hai người khác nhau cho hai id khác nhau");
});
