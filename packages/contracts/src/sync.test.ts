import { describe, it } from "vitest";

describe("sync: hợp đồng POST /api/sync", () => {
  it.todo("chấp nhận body { source: \"garmin\" }");
  it.todo("chấp nhận lần đồng bộ ở các trạng thái queued, running, succeeded, failed");
  it.todo("SYNC_COOLDOWN_SEC bằng 300 giây (giãn cách 5 phút mỗi người)");
  it.todo("retryNotice: chấp nhận lời hẹn thử lại khi status queued, mặc định null khi thiếu");
  it.todo("retryNotice: từ chối retryNotice khác null khi status là running, succeeded hoặc failed");
  it.todo("biên: chấp nhận cooldownRemainingSec = 0 và = 300");
  it.todo("từ chối source khác \"garmin\" hoặc body thiếu source");
  it.todo("từ chối source sai kiểu, ví dụ số 123");
  it.todo("từ chối cooldownRemainingSec âm, lớn hơn 300 hoặc không phải số nguyên");
  it.todo("từ chối trạng thái failed mà thiếu thông báo lỗi");
});

describe("sync: trạng thái và lỗi giãn cách", () => {
  it.todo("SyncStatus chấp nhận latestRun = null khi chưa đồng bộ lần nào");
  it.todo("SyncCooldownError có retryAfterSec từ 1 tới 300");
  it.todo("SyncCooldownError từ chối code khác RATE_LIMITED");
});
