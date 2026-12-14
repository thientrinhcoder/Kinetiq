import { RecommendationSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { HEADLINES, JOURNAL_SICK_HEADLINE, TRAINING } from "./copy.js";
import { recommend } from "./recommend.js";
import type { RecommendInput } from "./types.js";

// Nhật ký "Ốm / mệt" của ngày đang xét (Spec §10.1 mục 2, §10.2 dòng "Khuyên đi khám hoặc ốm"). Thứ Sáu 11/12/2026.
const stats = { n: 28, stage: "full" as const, mu: 52, sigma: 2 };
const reading = (date: string) => ({ date, hrvMs: 61, restingHrBpm: 52, respirationBrpm: 15 });

function input(patch: Partial<RecommendInput> = {}): RecommendInput {
  return {
    date: "2026-12-11",
    recovery: { value: 78, zone: "green" },
    sleepScore: 84,
    hrvZ: 0.3,
    baselines: { lnHrv: { ...stats, mu: Math.log(61), sigma: 0.1 }, restingHr: stats, respiration: { ...stats, mu: 15, sigma: 0.5 } },
    recentReadings: [reading("2026-12-09"), reading("2026-12-10"), reading("2026-12-11")],
    illnessSigns: false,
    strainLast7Days: [8, 9, 10, 7, 8, 9, 10],
    load: { acwr: 1.05, band: "optimal" },
    target: { min: 11.9, max: 14.9, cap: null },
    sleepNeedMin: 450,
    sleepDebtMin: 25,
    sleepConsistency: 86,
    bedtime: "22:30",
    intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 204 },
    weightKg: 68.5,
    exerciseHoursToday: 0.75,
    topSport28d: "running",
    ...patch,
  };
}

describe("recommend: nhật ký ghi Ốm / mệt", () => {
  it("không có nhật ký: sickJournal false hoặc vắng cho cùng kết quả (dải xanh, recovery_green)", () => {
    const without = recommend(input());
    expect(recommend(input({ sickJournal: false }))).toEqual(without);
    expect(without.driver).toBe("recovery_green");
  });

  it("dải xanh 78% nhưng ghi ốm: driver illness, nghỉ hoàn toàn, Strain mục tiêu tối đa 8,0, tiêu đề theo nhật ký", () => {
    const r = recommend(input({ sickJournal: true }));
    expect(r.status).toBe("ready");
    expect(r.driver).toBe("illness");
    expect(r.headline).toBe(JOURNAL_SICK_HEADLINE);
    expect(r.headline).toBe("Bạn ghi ốm / mệt trong nhật ký: nên nghỉ");
    expect(r.items[0]).toEqual({ kind: "training", text: TRAINING.illness() });
    expect(r.targetStrain).toEqual({ min: null, max: 8 });
    expect(() => RecommendationSchema.parse(r)).not.toThrow();
  });

  it("ghi ốm: mục tiêu phút cường độ chỉ báo phần thiếu, không gợi ý bù", () => {
    const text = recommend(input({ sickJournal: true })).items.map((i) => i.text).find((t) => t.includes("cường độ"));
    expect(text).toBe("Còn thiếu 96 phút cường độ để đạt 300 phút tuần này; hôm nay chưa nên bù cường độ");
  });

  it("ốm thắng cảnh báo HRV và dải đỏ: Hồi phục 22% cùng HRV thấp 3 ngày vẫn là driver illness, Strain ≤ 8", () => {
    const low = (date: string) => ({ date, hrvMs: 45, restingHrBpm: 52, respirationBrpm: 15 });
    const r = recommend(
      input({
        sickJournal: true,
        recovery: { value: 22, zone: "red" },
        hrvZ: -2.4,
        recentReadings: [low("2026-12-09"), low("2026-12-10"), low("2026-12-11")],
        target: { min: 5.1, max: 8.1, cap: 10 },
      }),
    );
    expect(r.driver).toBe("illness");
    expect(r.targetStrain?.max).toBeLessThanOrEqual(8);
    expect(r.facts.alerts.map((a) => a.code)).toContain("hrv_low_streak");
  });

  it("dấu hiệu sắp ốm mà không ghi nhật ký vẫn giữ tiêu đề dấu hiệu sắp ốm", () => {
    const high = (date: string) => ({ date, hrvMs: 45, restingHrBpm: 60, respirationBrpm: 17 });
    const r = recommend(
      input({
        illnessSigns: true,
        hrvZ: -2.4,
        recentReadings: [reading("2026-12-09"), reading("2026-12-10"), high("2026-12-11")],
      }),
    );
    expect(r.driver).toBe("illness");
    expect(r.headline).toBe(HEADLINES.illness);
  });

  it("chưa có Hồi phục: ghi ốm vẫn là insufficient_data (không đủ dữ liệu để xếp dải)", () => {
    const r = recommend(input({ sickJournal: true, recovery: null, target: null }));
    expect(r.status).toBe("insufficient_data");
    expect(r.driver).toBe("none");
  });
});
