import { describe, expect, it } from "vitest";
import { STRAIN, TEST_TOLERANCE } from "./params/v1.js";
import {
  computeDayStrain,
  heartRateReserve,
  muscularLoadKg,
  resolveHrMax,
  strainFromTrimp,
  trimp,
  zoneTrimp,
  type DayStrainInput,
} from "./strain.js";
import type { ActivityInput, HrSample, ProfileInput } from "./types.js";

const MIN = 60_000;

/** Người dùng mẫu Spec §13: nam, 38 tuổi, HRmax 184 đặt trên Garmin. */
const profile: ProfileInput = {
  birthYear: 1988,
  sex: "male",
  sleepNeedBaseMin: null,
  hrMaxBpm: 184,
  hrZoneFloorsBpm: null,
};

/** Đoạn nhịp tim đều, 1 phút/mẫu, bắt đầu `fromMin` phút sau `t0`. */
function segment(t0: Date, fromMin: number, minutes: number, bpm: number): HrSample[] {
  return Array.from({ length: minutes }, (_, i) => ({ ts: new Date(t0.getTime() + (fromMin + i) * MIN), bpm }));
}

function activity(id: string, t0: Date, fromMin: number, minutes: number, extra: Partial<ActivityInput> = {}): ActivityInput {
  return {
    id,
    type: "running",
    start: new Date(t0.getTime() + fromMin * MIN),
    durationSec: minutes * 60,
    avgHrBpm: null,
    hrZoneSec: null,
    strengthSets: [],
    ...extra,
  };
}

// Ngày 11/12/2026: dậy 06:00, đi ngủ 22:30 giờ Việt Nam.
const wake = new Date("2026-12-11T06:00:00+07:00");
const bedtime = new Date("2026-12-11T22:30:00+07:00");
const dayMinutes = (bedtime.getTime() - wake.getTime()) / MIN; // 990

/**
 * Cả ngày đeo 1 phút/mẫu: nghỉ nhịp 60 (x = 0,046 < 0,20, không cộng), chạy 45 phút nhịp 150 từ 07:00,
 * đi bộ 60 phút nhịp 97 từ 17:00 (nếu `withWalk`).
 */
function vectorDay(withWalk: boolean): DayStrainInput {
  const samples: HrSample[] = [];
  for (let m = 0; m < dayMinutes; m += 1) {
    const run = m >= 60 && m < 105;
    const walk = withWalk && m >= 660 && m < 720;
    samples.push({ ts: new Date(wake.getTime() + m * MIN), bpm: run ? 150 : walk ? 97 : 60 });
  }
  const activities = [activity("run-1", wake, 60, 45)];
  if (withWalk) activities.push(activity("walk-1", wake, 660, 60, { type: "walking" }));
  return {
    day: { date: "2026-12-11", window: { start: wake, end: bedtime }, samples, activities },
    profile,
    hrRestBpm: 54,
    maxHr28dBpm: null,
    bodyWeightKg: 72,
  };
}

describe("Test vector Spec §13, Strain", () => {
  it("chạy 45 phút nhịp 150: TRIMP 87,8, Strain buổi chạy 9,8", () => {
    const r = computeDayStrain(vectorDay(false));
    const run = r.activities.find((a) => a.activityId === "run-1")!;
    expect(run.trimp).toBeCloseTo(87.8, 1);
    expect(Math.abs(run.strain - 9.79)).toBeLessThanOrEqual(TEST_TOLERANCE.strain);
    expect(Number(run.strain.toFixed(1))).toBe(9.8);
    // Ngày chỉ có buổi chạy: nghỉ nhịp 60 không cộng nên Strain ngày bằng buổi chạy.
    expect(r.trimp).toBeCloseTo(run.trimp, 9);
  });

  it("thêm đi bộ 60 phút nhịp 97: Strain ngày 11,0 (TRIMP ≈ 111,77), không cộng Strain các buổi", () => {
    const r = computeDayStrain(vectorDay(true));
    const walk = r.activities.find((a) => a.activityId === "walk-1")!;
    expect(walk.trimp).toBeCloseTo(24.0, 1);
    expect(r.trimp).toBeCloseTo(111.77, 1);
    expect(Math.abs(r.value - 11.046)).toBeLessThanOrEqual(TEST_TOLERANCE.strain);
    expect(Number(r.value.toFixed(1))).toBe(11.0);
    const sumOfStrains = r.activities.reduce((s, a) => s + a.strain, 0);
    expect(r.value).toBeLessThan(sumOfStrains);
    expect(r.flags).toEqual([]);
    expect(r.wearCoverage).toBeCloseTo(989 / 990, 9);
  });

  it("% dự trữ: x(150) = 0,7385, x(97) = 0,3308 với HRrest 54, HRmax 184", () => {
    expect(heartRateReserve(150, { hrRestBpm: 54, hrMaxBpm: 184 })).toBeCloseTo(0.7385, 4);
    expect(heartRateReserve(97, { hrRestBpm: 54, hrMaxBpm: 184 })).toBeCloseTo(0.3308, 4);
  });
});

describe("Strain tăng đơn điệu theo TRIMP (Spec §6.3)", () => {
  it("dãy TRIMP tăng cho Strain không giảm, nằm trong 0–21", () => {
    const trimps = [0, 0.5, 1, 5, 15, 50, 87.8, 112, 250, 600, 1000, 5000, 1e6];
    const strains = trimps.map(strainFromTrimp);
    for (let i = 1; i < strains.length; i += 1) expect(strains[i]!).toBeGreaterThanOrEqual(strains[i - 1]!);
    expect(strains[0]).toBe(0);
    expect(strains.at(-1)).toBe(STRAIN.scale.max);
  });

  it("bảng mẫu §6.3: TRIMP 15 → 3,1; 50 → 7,1; 112 → 11,1; 250 → 15,6; 600 → 20,9", () => {
    const table: [number, number][] = [
      [15, 3.1],
      [50, 7.1],
      [112, 11.1],
      [250, 15.6],
      [600, 20.9],
    ];
    for (const [t, s] of table) expect(Number(strainFromTrimp(t).toFixed(1))).toBe(s);
  });

  it("thêm phút tập làm TRIMP ngày tăng thì Strain ngày không giảm", () => {
    const params = { hrRestBpm: 54, hrMaxBpm: 184, sex: "male" as const };
    let prev = -1;
    for (const minutes of [0, 10, 20, 45, 90, 180]) {
      const t = trimp([...segment(wake, 0, minutes, 150), ...segment(wake, minutes, 1, 60)], params);
      const s = strainFromTrimp(t);
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
  });
});

describe("TRIMP Spec §6.2, tính tay", () => {
  const params = { hrRestBpm: 54, hrMaxBpm: 184, sex: "male" as const };

  it("Δt tối đa 5 phút: hai mẫu cách 20 phút chỉ cộng 5 phút cho mẫu đầu", () => {
    const samples = [
      { ts: new Date(wake.getTime()), bpm: 150 },
      { ts: new Date(wake.getTime() + 20 * MIN), bpm: 60 },
    ];
    const perMin = 0.7385 * 0.64 * Math.exp(1.92 * 0.7385);
    expect(trimp(samples, params)).toBeCloseTo(5 * perMin, 2);
  });

  it("ngưỡng x = 0,20: mẫu ở x = 0,19 cho 0, mẫu ở x = 0,20 được tính", () => {
    const below = [
      { ts: new Date(wake.getTime()), bpm: 78.7 }, // x = 24,7 / 130 = 0,19
      { ts: new Date(wake.getTime() + MIN), bpm: 60 },
    ];
    const at = [
      { ts: new Date(wake.getTime()), bpm: 80 }, // x = 26 / 130 = 0,20
      { ts: new Date(wake.getTime() + MIN), bpm: 60 },
    ];
    expect(trimp(below, params)).toBe(0);
    expect(trimp(at, params)).toBeCloseTo(0.2 * 0.64 * Math.exp(1.92 * 0.2), 9);
  });

  it("bỏ mẫu x < 0,20 và mẫu ngoài 30–230; mẫu cuối không cộng", () => {
    const samples = [
      { ts: new Date(wake.getTime()), bpm: 78 }, // x = 0,185 < 0,20
      { ts: new Date(wake.getTime() + MIN), bpm: 250 }, // ngoài 30–230, bỏ
      { ts: new Date(wake.getTime() + 2 * MIN), bpm: 150 }, // cuối dãy, không có mẫu kế
    ];
    expect(trimp(samples, params)).toBe(0);
  });

  it("b theo giới tính: nữ 1,67 cho TRIMP nhỏ hơn nam 1,92", () => {
    const samples = [...segment(wake, 0, 10, 150), ...segment(wake, 10, 1, 60)];
    expect(trimp(samples, { ...params, sex: "female" })).toBeLessThan(trimp(samples, params));
  });
});

describe("resolveHrMax (Spec §6.1, quyết định 11/12/2026)", () => {
  it("ưu tiên HRmax trên hồ sơ (Garmin maxHeartRateUsed)", () => {
    expect(resolveHrMax({ profile, date: "2026-12-11", maxHr28dBpm: 199 })).toEqual({
      bpm: 184,
      source: "profile",
      flags: [],
    });
  });

  it("không có HRmax hồ sơ: 208 − 0,7 × 38 = 181,4", () => {
    const r = resolveHrMax({ profile: { ...profile, hrMaxBpm: null }, date: "2026-12-11", maxHr28dBpm: 199 });
    expect(r.source).toBe("age");
    expect(r.bpm).toBeCloseTo(181.4, 9);
    expect(r.flags).toEqual([]);
  });

  it("không có tuổi: nhịp cao nhất 28 ngày, gắn cờ default_profile_used", () => {
    const r = resolveHrMax({
      profile: { ...profile, hrMaxBpm: null, birthYear: null },
      date: "2026-12-11",
      maxHr28dBpm: 191,
    });
    expect(r).toEqual({ bpm: 191, source: "max_28d", flags: ["default_profile_used"] });
  });
});

describe("Dự phòng theo vùng khi không có chuỗi nhịp tim", () => {
  it("ngày không có mẫu: Strain ngày chỉ từ hoạt động, gắn activities_only và low_wear_coverage", () => {
    const input = vectorDay(false);
    const zones = [0, 600, 1200, 900, 0] as const;
    const r = computeDayStrain({
      ...input,
      day: { ...input.day, samples: [], activities: [activity("run-1", wake, 60, 45, { hrZoneSec: zones })] },
    });
    const expected = zoneTrimp(zones, { hrRestBpm: 54, hrMaxBpm: 184, sex: "male" }, null);
    // Vùng Karvonen §8: điểm giữa vùng 2, 3, 4 là 0,65; 0,75; 0,85.
    const f = (x: number) => x * 0.64 * Math.exp(1.92 * x);
    expect(expected).toBeCloseTo(10 * f(0.65) + 20 * f(0.75) + 15 * f(0.85), 9);
    expect(r.trimp).toBeCloseTo(expected, 9);
    expect(r.value).toBeCloseTo(strainFromTrimp(expected), 9);
    expect(r.flags).toEqual(expect.arrayContaining(["activities_only", "low_wear_coverage"]));
  });
});

describe("Tải cơ bắp Spec §6.4", () => {
  it("Σ lần × kg; bài không tạ dùng 0,5 × cân nặng; không cộng vào Strain", () => {
    const sets = [
      { category: "squat", reps: 10, weightKg: 60 },
      { category: "push_up", reps: 20, weightKg: null },
    ];
    expect(muscularLoadKg(sets, 72)).toEqual({ kg: 10 * 60 + 20 * 0.5 * 72, skippedSets: 0 });
    const input = vectorDay(false);
    const withSets = computeDayStrain({
      ...input,
      day: { ...input.day, activities: [activity("run-1", wake, 60, 45, { strengthSets: sets })] },
    });
    expect(withSets.muscularLoadKg).toBe(1320);
    expect(withSets.value).toBeCloseTo(computeDayStrain(input).value, 12);
  });

  it("chưa có cân nặng: bỏ bài không tạ", () => {
    expect(muscularLoadKg([{ category: "pull_up", reps: 8, weightKg: null }], null)).toEqual({ kg: 0, skippedSets: 1 });
  });
});

describe("Cờ không tính được Strain và bỏ hiệp không tạ", () => {
  it("thiếu HRrest: Strain 0, cờ strain_not_computable; đủ HRmax và HRrest thì không có cờ", () => {
    const input = vectorDay(true);
    const r = computeDayStrain({ ...input, hrRestBpm: null });
    expect(r.value).toBe(0);
    expect(r.trimp).toBe(0);
    expect(r.flags).toContain("strain_not_computable");
    expect(computeDayStrain(input).flags).not.toContain("strain_not_computable");
  });

  it("không có HRmax hồ sơ, tuổi lẫn nhịp cao nhất 28 ngày: cờ strain_not_computable", () => {
    const input = vectorDay(true);
    const r = computeDayStrain({ ...input, profile: { ...profile, hrMaxBpm: null, birthYear: null } });
    expect(r.value).toBe(0);
    expect(r.flags).toContain("strain_not_computable");
  });

  it("hiệp không tạ khi chưa có cân nặng: cờ bodyweight_sets_skipped, tải chỉ tính hiệp có tạ", () => {
    const input = vectorDay(false);
    const sets = [
      { category: "squat", reps: 10, weightKg: 60 },
      { category: "push_up", reps: 20, weightKg: null },
    ];
    const day = { ...input.day, activities: [activity("run-1", wake, 60, 45, { strengthSets: sets })] };
    const skipped = computeDayStrain({ ...input, day, bodyWeightKg: null });
    expect(skipped.muscularLoadKg).toBe(600);
    expect(skipped.flags).toContain("bodyweight_sets_skipped");
    expect(computeDayStrain({ ...input, day }).flags).not.toContain("bodyweight_sets_skipped");
  });
});

describe("Ca chưa có test chạy thật", () => {
  it.todo("độ phủ đeo dưới 60% giờ thức gắn cờ low_wear_coverage nhưng Strain vẫn tính");
  it.todo("vùng Garmin của người dùng: điểm giữa vùng theo nhịp đổi sang % dự trữ");
  it.todo("buổi tập không có mẫu nhịp tim lẫn giây theo vùng có TRIMP 0");
  it.todo("mẫu trùng thời điểm không cộng Δt");
  it.todo("buổi tập cuối ngày: Δt mẫu cuối bị cắt ở giờ kết thúc buổi");
});
