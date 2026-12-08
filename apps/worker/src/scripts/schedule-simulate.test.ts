import { describe, it } from "vitest";

describe("worker: lệnh schedule:simulate (đồng hồ giả)", () => {
  it.todo("simulationWindow('2026-12-09') là [2026-12-08T23:45+07:00, 2026-12-09T23:45+07:00)");
  it.todo("đi 1.440 phút, gọi nhịp mốc cố định ở 6 giờ chẵn và nhịp morning mỗi phút: 1.446 nhịp");
  it.todo("lần đầu gửi mới 14 job cho hai người thử; pgboss.job có 7 job mỗi người, khớp plannedSlotsForDay");
  it.todo("chạy lần hai gửi mới 0 job, số job mỗi người vẫn 7");
  it.todo("biên: người tin 00:10 có job 23:55 ngày hôm trước nằm trong cửa sổ của ngày");
  it.todo("lỗi: thiếu hoặc thừa job so với kế hoạch thì in 'KHÔNG ĐẠT' và thoát mã 1");
  it.todo("lỗi: pg-boss chưa cài (chưa queue:migrate) thì thoát mã 1 với lời lỗi");
});
