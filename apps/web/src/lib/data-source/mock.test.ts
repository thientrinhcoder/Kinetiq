import { describe, it } from "vitest";

describe("createMockDataSource", () => {
  it.todo("ready: getToday trả todayReadyFixture (Hồi phục 72, cập nhật 14:02)");
  it.todo("learning: getToday trả todayLearningFixture, đang học 5/14 ngày, Hồi phục null");
  it.todo("getHealth trả healthOkFixture");
  it.todo("requestSync trả syncQueuedFixture; kịch bản sync-failed trả syncFailedFixture");
  it.todo("rate-limited: mọi hàm ném ApiClientError rate_limited, retryAfterSec 120, thông điệp từ rateLimitedErrorFixture");
  it.todo("unauthorized: ném kind unauthorized");
  it.todo("offline: ném kind network");
  it.todo("delayMs > 0 chờ đúng thời gian trước khi trả; mặc định 0 trả ngay");
  it.todo("trả bản sao, sửa kết quả không làm hỏng fixture dùng chung");
  it.todo("không gọi fetch trong bất kỳ kịch bản nào");
});
