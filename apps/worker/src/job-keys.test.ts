import { describe, it } from "vitest";

describe("worker: mốc và khoá chống trùng", () => {
  it.todo("formatSlot(2026-12-07T23:00:00Z) trả '2026-12-08T06:00+07:00' theo giờ Asia/Ho_Chi_Minh");
  it.todo("formatSlot cắt tới phút: 06:00:59 và 06:00:00 cho cùng mốc");
  it.todo("biên: mốc 17:00Z ngày 31/12/2026 sang ngày 01/01/2027 giờ Việt Nam");
  it.todo("lỗi: formatSlot nhận Date không hợp lệ thì ném 'Mốc không hợp lệ'");
  it.todo("scheduledSlotOf cắt createdOn 2026-12-07T23:00:03.120Z xuống mốc 2026-12-07T23:00:00Z");
  it.todo("scheduledSlotOf: lần thử lại của cùng job tick (createdOn không đổi) cho cùng mốc");
  it.todo("lỗi: scheduledSlotOf nhận Date không hợp lệ thì ném 'Mốc không hợp lệ'");
  it.todo("syncUserKey('u_lan', '2026-12-08T06:00+07:00') trả 'u_lan:2026-12-08T06:00+07:00'");
  it.todo("lỗi: syncUserKey thiếu userId hoặc mốc thì ném lỗi");
  it.todo("jobIdFromKey cùng hàng đợi và khoá luôn trả cùng UUID dạng v5");
  it.todo("jobIdFromKey khác hàng đợi hoặc khác khoá thì khác UUID");
});
