import { describe, it } from "vitest";

describe("worker: hàng đợi pg-boss", () => {
  it.todo("QUEUES gồm đúng sync-user và recompute-scores");
  it.todo("sync-user: policy standard, thử lại 3 lần, lùi luỹ thừa từ 60 giây, trần 1800 giây, hết hạn 900 giây");
  it.todo("recompute-scores: policy short để mỗi <user>:<ngày> chỉ một job đang chờ");
  it.todo("ensureQueues tạo hàng đợi còn thiếu và trả tên vừa tạo; chạy lần hai trả mảng rỗng");
  it.todo("lỗi: assertQueuesExist thiếu hàng đợi thì ném lỗi chỉ lệnh queue:migrate");
  it.todo("sendSyncUser theo lịch gửi id = jobIdFromKey('sync-user', '<user>:<mốc>') và singletonKey '<user>:<mốc>'");
  it.todo("sendSyncUser theo lịch gửi lần hai cùng người và mốc trả null (kể cả sau khi worker khởi động lại)");
  it.todo("sendSyncUser thủ công gửi priority 10, id ngẫu nhiên, không chống trùng theo mốc");
  it.todo("sendSyncUser thủ công giữ runId trong payload để handler cập nhật đúng dòng sync_runs");
  it.todo("lỗi: sendSyncUser theo lịch thiếu slot thì ném lỗi, không gửi job");
  it.todo("sendRecomputeScores gửi singletonKey '<user>:<ngày>'; job thứ hai khi job đầu còn chờ trả null");
});
