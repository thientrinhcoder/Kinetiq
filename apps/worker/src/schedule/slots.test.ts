import { describe, it } from "vitest";

describe("worker: mốc đồng bộ theo lịch (hàm thuần)", () => {
  it.todo("plannedSlotsForDay: người tin 06:30 ngày 2026-12-09 có 7 job: 02:00, 06:00, 06:15 (morning), 10:00, 14:00, 18:00, 22:00");
  it.todo("plannedSlotsForDay: người đặt tin 07:00 có job trước tin sáng 2026-12-09T06:45+07:00");
  it.todo("plannedSlotsForDay: hai người cho 14 job, sắp theo người rồi theo mốc");
  it.todo("plannedSlotsForDay: danh sách người rỗng trả mảng rỗng");
  it.todo("biên: tin 00:10 ngày 2026-12-09 cho mốc 2026-12-08T23:55+07:00 (ngày hôm trước)");
  it.todo("biên: tin 06:15 có mốc trước tin sáng trùng mốc 06:00 thì gộp vào job mốc cố định, người đó còn 6 job");
  it.todo("isFixedSlotInstant: 06:00 và 22:00 giờ Việt Nam là mốc cố định; 06:15 và 06:00:30 thì không");
  it.todo("dueMorningSlots: người tin 06:15 không có job morning ở nhịp 06:00 vì job mốc cố định đã lo");
  it.todo("biên: morning_time có giây (06:30:45) tính như 06:30");
  it.todo("biên: ngày 2026-12-31 với tin 00:05 cho mốc 2026-12-30T23:50+07:00; ngày 2027-01-01 có mốc 02:00 năm mới");
  it.todo("lỗi: ngày '2026-02-30' hoặc '09/12/2026' ném 'Ngày không hợp lệ'");
  it.todo("lỗi: morning_time '24:00' hoặc '7:00' ném 'Giờ không hợp lệ'");
  it.todo("zonedInstant('2026-12-09', '06:00') bằng 2026-12-08T23:00:00Z");
  it.todo("nominalFixedSlot: createdOn 06:00:03 với giờ 06:00 cho 06:00 cùng ngày");
  it.todo("nominalFixedSlot: job bù mốc 22:00 tạo lúc 00:30 hôm sau cho 22:00 hôm trước, không lấy phút lúc bù");
  it.todo("lỗi: nominalFixedSlot nhận Date không hợp lệ ném 'Mốc không hợp lệ'");
  it.todo("dueMorningSlots: nhịp 06:45:03 trả job 06:45 cho người tin 07:00, không trả người tin 06:30");
  it.todo("dueMorningSlots: nhịp 06:59 vẫn trả mốc 06:45 (cửa sổ 15 phút cho nhịp bù), nhịp 07:00 không trả nữa");
  it.todo("dueMorningSlots: nhịp 06:44 chưa trả mốc 06:45");
  it.todo("biên: dueMorningSlots nhịp 23:55 ngày 08/12 trả mốc của người tin 00:10 ngày 09/12");
  it.todo("fixedSlotJobs gắn cùng mốc cho mọi người, trigger 'schedule'");
  it.todo("plannedJobKey: schedule → '<user>:<mốc>', morning → '<user>:<mốc>:morning'");
});
