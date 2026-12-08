import { describe, it } from "vitest";

describe("worker: cập nhật sync_runs", () => {
  it.todo("markSyncRunRunning chuyển queued thành running, đặt started_at, trả true");
  it.todo("markSyncRunSucceeded chuyển running thành succeeded, đặt finished_at không sớm hơn started_at");
  it.todo("markSyncRunFailed chuyển running thành failed kèm error_message và finished_at");
  it.todo("biên: pg-boss thử lại sau failed thì markSyncRunRunning đưa dòng về running và xoá error_message cũ");
  it.todo("biên: error_message dài hơn 500 ký tự bị cắt; chuỗi rỗng thay bằng 'Đồng bộ thất bại không rõ lý do.'");
  it.todo("lỗi: runId không tồn tại hoặc dòng đã succeeded thì markSyncRunRunning trả false, không đổi gì");
  it.todo("lỗi: runId của người khác với userId của job thì không cập nhật được (lọc user_id và RLS)");
});
