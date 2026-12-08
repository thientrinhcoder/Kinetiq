import { describe, it } from "vitest";

describe("worker: handler sync-user", () => {
  it.todo("job thủ công có runId: gọi syncUser với runId đó, dòng sync_runs đi queued → running → succeeded");
  it.todo("job theo lịch không có runId: syncUser tạo dòng sync_runs mới với trigger 'schedule'");
  it.todo("job trước tin sáng có runTrigger morning: dòng sync_runs mới mang trigger 'morning'");
  it.todo("cửa sổ đồng bộ là hôm nay và hai ngày trước theo giờ Asia/Ho_Chi_Minh (now 2026-12-08T18:30Z → 2026-12-07..2026-12-09)");
  it.todo("syncUser trả failed: handler không ném lại, job hoàn tất, sync_runs giữ lỗi đã ghi");
  it.todo("biên: job lặp lại cho run đã succeeded thì không đổi finished_at");
  it.todo("đăng ký với priority true để job thủ công priority 10 chạy trước job theo lịch");
});
