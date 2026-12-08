import { describe, it } from "vitest";

describe("worker: đăng ký lịch pg-boss", () => {
  it.todo("SYNC_SCHEDULES có 7 lịch: slot-0200 … slot-2200 (cron '0 2 * * *' … '0 22 * * *') và morning ('* * * * *')");
  it.todo("mỗi lịch mốc cố định mang data { kind: 'schedule', time: 'HH:MM' } để biết giờ danh nghĩa khi bù");
  it.todo("registerSyncSchedules gọi schedule với tz Asia/Ho_Chi_Minh và missed 'once'");
  it.todo("khởi động lại worker (gọi lại registerSyncSchedules) vẫn đúng 7 dòng trong pgboss.schedule, không trùng");
  it.todo("biên: lịch cũ có khoá không còn trong danh sách (ví dụ slot-0300) bị unschedule và được trả về");
  it.todo("lỗi: hàng đợi sync-schedule chưa có thì schedule ném lỗi, worker dừng và chỉ lệnh queue:migrate");
});
