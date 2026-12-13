import { describe, expect, it } from "vitest";
import { recentVietnamDays, recomputeDayCount } from "./recompute-scores-queue.service.js";

// 13/12/2026 21:30 giờ Việt Nam.
const NOW = new Date("2026-12-13T14:30:00.000Z");

describe("cửa sổ tính lại điểm", () => {
  it("28 ngày liền nhau kết thúc hôm nay giờ Việt Nam", () => {
    const days = recentVietnamDays(28, NOW);
    expect(days).toHaveLength(28);
    expect(days[0]).toBe("2026-11-16");
    expect(days.at(-1)).toBe("2026-12-13");
  });

  it("lần khám gần thì vẫn 28 ngày; lần khám cũ tính lại từ ngày khám, tối đa một năm", () => {
    expect(recomputeDayCount("2026-12-05", NOW)).toBe(28);
    expect(recomputeDayCount("2026-10-14", NOW)).toBe(61);
    expect(recentVietnamDays(recomputeDayCount("2026-10-14", NOW), NOW)[0]).toBe("2026-10-14");
    expect(recomputeDayCount("2020-01-01", NOW)).toBe(365);
  });
});
