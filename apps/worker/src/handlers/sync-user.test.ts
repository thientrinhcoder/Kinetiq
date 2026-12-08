import { describe, it } from "vitest";

describe("worker: handler sync-user", () => {
  it.todo("job thủ công có runId: dòng sync_runs đi queued → running → succeeded");
  it.todo("job đồng bộ ném lỗi: dòng thành failed với 'Đồng bộ thất bại: <lý do>', lỗi được ném lại để pg-boss thử lại");
  it.todo("biên: job có runId nhưng dòng không còn (API đã xoá vì gửi job lỗi) thì bỏ qua, job hoàn tất không lỗi");
  it.todo("biên: job lặp lại cho run đã succeeded thì bỏ qua, không đổi finished_at");
  it.todo("lỗi: job theo lịch (không có runId) vẫn ném 'Hàng đợi sync-user chưa có handler (#44)'");
  it.todo("đăng ký với priority true để job thủ công priority 10 chạy trước job theo lịch");
});
