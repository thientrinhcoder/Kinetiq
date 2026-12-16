import { RecommendationSchema } from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { intensityMakeUp, recommend } from "./recommend.js";
import type { RecommendInput } from "./types.js";

// Mục tiêu phút cường độ tuần của Garmin (Spec §10.5). Thứ Sáu 11/12/2026, tuần bắt đầu thứ Hai 07/12.
const stats = { n: 28, stage: "full" as const, mu: 52, sigma: 2 };
const reading = (date: string) => ({ date, hrvMs: 61, restingHrBpm: 52, respirationBrpm: 15 });

function input(patch: Partial<RecommendInput> = {}): RecommendInput {
  const date = patch.date ?? "2026-12-11";
  return {
    date,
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
    weightKg: 70,
    exerciseHoursToday: 1,
    topSport28d: "running",
    ...patch,
  };
}

const intensityText = (r: ReturnType<typeof recommend>) => r.items.map((i) => i.text).find((t) => t.includes("cường độ"));

describe("intensityMakeUp", () => {
  it("chia đều số buổi ít nhất, mỗi buổi tối đa 60 phút, làm tròn lên bội của 5", () => {
    expect(intensityMakeUp(96, 3)).toEqual({ count: 2, minutes: 50 });
    expect(intensityMakeUp(156, 3)).toEqual({ count: 3, minutes: 55 });
    expect(intensityMakeUp(60, 1)).toEqual({ count: 1, minutes: 60 });
  });

  it("buổi bù không ngắn hơn 20 phút", () => {
    expect(intensityMakeUp(1, 3)).toEqual({ count: 1, minutes: 20 });
    expect(intensityMakeUp(15, 1)).toEqual({ count: 1, minutes: 20 });
  });

  it("biên số ngày: 180 phút vừa đủ 3 ngày, 181 phút cần 4 buổi nên không lập kế hoạch", () => {
    expect(intensityMakeUp(180, 3)).toEqual({ count: 3, minutes: 60 });
    expect(intensityMakeUp(181, 3)).toBeNull();
  });
});

describe("recommend: mục tiêu phút cường độ tuần", () => {
  it("còn thiếu: nêu phần thiếu và kế hoạch buổi vùng 2, facts có số của tuần", () => {
    const r = recommend(input());
    expect(intensityText(r)).toBe("Còn thiếu 96 phút cường độ để đạt 300 phút tuần này: thêm 2 buổi vùng 2 × 50 phút");
    expect(r.facts.intensityWeek).toEqual({ weekStart: "2026-12-07", goalMin: 300, doneMin: 204, remainingMin: 96 });
    expect(() => RecommendationSchema.parse(r)).not.toThrow();
  });

  it("dòng đứng ngay sau dòng tập luyện chính, trước giấc ngủ", () => {
    const kinds = recommend(input()).items.map((i) => i.kind);
    expect(kinds.slice(0, 3)).toEqual(["training", "training", "sleep"]);
  });

  it("đã đạt đúng mục tiêu hoặc vượt: không có dòng, remainingMin về 0", () => {
    for (const doneMin of [300, 345]) {
      const r = recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin } }));
      expect(intensityText(r)).toBeUndefined();
      expect(r.facts.intensityWeek?.remainingMin).toBe(0);
    }
  });

  it("thiếu đúng 1 phút vẫn có dòng, buổi bù 20 phút", () => {
    const r = recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 299 } }));
    expect(intensityText(r)).toBe("Còn thiếu 1 phút cường độ để đạt 300 phút tuần này: thêm 1 buổi vùng 2 × 20 phút");
  });

  it("không có mục tiêu hoặc thiếu số của một ngày trong tuần: bỏ dòng và ghi lý do", () => {
    const r = recommend(input({ intensityWeek: null }));
    expect(intensityText(r)).toBeUndefined();
    expect(r.facts.intensityWeek).toBeNull();
    expect(r.facts.skipped.map((s) => s.rule)).toContain("intensity_goal");
  });

  it("không đủ ngày còn lại để bù: chỉ báo phần thiếu", () => {
    const r = recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 119 } }));
    expect(intensityText(r)).toBe("Còn thiếu 181 phút cường độ để đạt 300 phút tuần này");
  });

  it("Chủ nhật còn một ngày: tối đa một buổi", () => {
    const r = recommend(
      input({ date: "2026-12-13", recentReadings: [reading("2026-12-11"), reading("2026-12-12"), reading("2026-12-13")], intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 250 } }),
    );
    expect(intensityText(r)).toBe("Còn thiếu 50 phút cường độ để đạt 300 phút tuần này: thêm 1 buổi vùng 2 × 50 phút");
  });

  it("Hồi phục thấp: dải đỏ không khuyên bù, chỉ báo phần thiếu", () => {
    const r = recommend(input({ recovery: { value: 25, zone: "red" }, target: { min: 5, max: 12, cap: 10 } }));
    expect(r.driver).toBe("recovery_red");
    expect(intensityText(r)).toBe("Còn thiếu 96 phút cường độ để đạt 300 phút tuần này; hôm nay chưa nên bù cường độ");
  });

  it("dải vàng vẫn được buổi vùng 2", () => {
    const r = recommend(input({ recovery: { value: 55, zone: "yellow" }, target: { min: 8.5, max: 11.5, cap: null } }));
    expect(intensityText(r)).toContain("thêm 2 buổi vùng 2 × 50 phút");
  });

  it("ốm hoặc cảnh báo §9 cũng không khuyên bù", () => {
    const sick = recommend(input({ illnessSigns: true }));
    expect(sick.driver).toBe("illness");
    expect(intensityText(sick)).toContain("chưa nên bù cường độ");
  });

  it("ném RangeError khi tuần bắt đầu sau ngày xem, mục tiêu không dương hoặc phút âm", () => {
    expect(() => recommend(input({ intensityWeek: { weekStart: "2026-12-12", goalMin: 300, doneMin: 0 } }))).toThrow(RangeError);
    expect(() => recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 0, doneMin: 0 } }))).toThrow(RangeError);
    expect(() => recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: -1 } }))).toThrow(RangeError);
  });
});

describe("recommend: dinh dưỡng chỉ còn nước", () => {
  it("không còn hạn cà phê và hạn ăn tối; nước 70 kg + 1 giờ = 2.700 ml", () => {
    const r = recommend(input());
    const text = r.items.map((i) => i.text).join(" | ");
    expect(text).not.toMatch(/cà phê|ăn tối/);
    expect(r.items.find((i) => i.kind === "nutrition")?.text).toBe("Uống khoảng 2.700 ml nước");
    expect(r.facts).not.toHaveProperty("caffeineCutoff");
    expect(r.facts).not.toHaveProperty("dinnerCutoff");
  });

  it("không có cân nặng: bỏ dòng dinh dưỡng", () => {
    expect(recommend(input({ weightKg: null })).items.some((i) => i.kind === "nutrition")).toBe(false);
  });
});

describe("recommend: phút theo vùng tim và vùng nên tập", () => {
  const zones = { z1: 40, z2: 120, z3: 10, z4: 8, z5: 2 };

  it("facts giữ phút từng vùng của tuần và zoneGuidance theo mục tiêu thể lực", () => {
    const r = recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 150, doneMin: 140, zones }, trainingGoal: "maintain" }));
    expect(r.facts.intensityWeek).toEqual({ weekStart: "2026-12-07", goalMin: 150, doneMin: 140, remainingMin: 10, zones });
    expect(r.facts.zoneGuidance).toMatchObject({ goal: "maintain", focusZone: 3, reason: "tempo_deficit" });
    expect(r.items[0]!.text).toBe("Vùng 3 tempo 30–45 phút môn chạy bộ");
    expect(() => RecommendationSchema.parse(r)).not.toThrow();
  });

  it("không truyền mục tiêu thể lực thì dùng Duy trì", () => {
    expect(recommend(input()).facts.zoneGuidance?.goal).toBe("maintain");
  });

  it("dải đỏ: vùng 1 lý do recovery, dòng tập giữ nguyên câu dải đỏ", () => {
    const r = recommend(input({ recovery: { value: 25, zone: "red" }, intensityWeek: { weekStart: "2026-12-07", goalMin: 150, doneMin: 0, zones } }));
    expect(r.facts.zoneGuidance).toMatchObject({ focusZone: 1, reason: "recovery" });
    expect(r.driver).toBe("recovery_red");
  });

  it("chưa có Hồi phục: zoneGuidance null", () => {
    expect(recommend(input({ recovery: null, sleepScore: null })).facts.zoneGuidance).toBeNull();
  });

  it("chưa có Hồi phục: facts vẫn giữ phút vùng tim tuần nhưng không thêm dòng gợi ý bù", () => {
    const r = recommend(input({ recovery: null, sleepScore: null, intensityWeek: { weekStart: "2026-12-07", goalMin: 150, doneMin: 59, zones } }));
    expect(r.status).toBe("insufficient_data");
    expect(r.facts.intensityWeek).toEqual({ weekStart: "2026-12-07", goalMin: 150, doneMin: 59, remainingMin: 91, zones });
    expect(r.items.some((i) => i.text.includes("cường độ"))).toBe(false);
    expect(() => RecommendationSchema.parse(r)).not.toThrow();
  });

  it("lỗi: phút vùng âm ném RangeError", () => {
    const bad = { ...zones, z3: -1 };
    expect(() => recommend(input({ intensityWeek: { weekStart: "2026-12-07", goalMin: 150, doneMin: 0, zones: bad } }))).toThrow(RangeError);
  });
});
