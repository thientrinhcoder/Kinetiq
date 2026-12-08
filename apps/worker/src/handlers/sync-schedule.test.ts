import { describe, it } from "vitest";

describe("worker: handler sync-schedule", () => {
  it.todo("register đăng ký lịch trước rồi mới work hàng đợi sync-schedule với includeMetadata");
  it.todo("mỗi job nhịp gọi runScheduleTick với data của lịch và createdOn của job");
  it.todo("HANDLERS có thêm sync-schedule; assertQueuesExist kiểm cả sync-schedule");
  it.todo("biên: nhịp morning không có ai đến hạn thì không ghi log");
  it.todo("lỗi: runScheduleTick ném lỗi thì job nhịp thành retry, tối đa 2 lần, cách 10 giây");
});
