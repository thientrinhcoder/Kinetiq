import { describe, it } from "vitest";

describe("history-load: hợp đồng nạp thêm lịch sử", () => {
  it.todo("HistoryLoadRequest nhận 3m, 1y, 2y; từ chối 5y, số và thân rỗng");
  it.todo("HistoryLoad từ chối daysLoaded lớn hơn daysTotal");
  it.todo("GarminHistory nhận load null và options rỗng khi blockedBy là not_connected");
});
