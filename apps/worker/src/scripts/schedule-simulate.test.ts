import { describe, expect, it } from "vitest";
import { simulationWindow } from "./schedule-simulate.js";

describe("worker: lệnh schedule:simulate (đồng hồ giả)", () => {
  it("simulationWindow('2026-12-09') là cả ngày [2026-12-09T00:00+07:00, 2026-12-10T00:00+07:00)", () => {
    const { from, to } = simulationWindow("2026-12-09");
    expect(from.toISOString()).toBe("2026-12-08T17:00:00.000Z");
    expect(to.toISOString()).toBe("2026-12-09T17:00:00.000Z");
  });
  it.todo("đi 1.440 phút, gọi nhịp mốc cố định ở 6 giờ chẵn và nhịp morning mỗi phút: 1.446 nhịp");
  it.todo("lần đầu gửi mới 14 job cho hai người thử; pgboss.job có 7 job mỗi người, khớp plannedSlotsForDay");
  it.todo("chạy lần hai gửi mới 0 job, số job mỗi người vẫn 7");
  it.todo("biên: người giờ 00:10 có job 00:10 nằm trong cửa sổ của ngày");
  it.todo("lỗi: thiếu hoặc thừa job so với kế hoạch thì in 'KHÔNG ĐẠT' và thoát mã 1");
  it.todo("lỗi: pg-boss chưa cài (chưa queue:migrate) thì thoát mã 1 với lời lỗi");
});
