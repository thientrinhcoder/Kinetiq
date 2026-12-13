import {
  StoredRecoveryComponentsSchema,
  StoredSleepComponentsSchema,
  StoredStrainComponentsSchema,
  StoredStressComponentsSchema,
  StoredReadinessComponentsSchema,
  StoredTrainingStatusComponentsSchema,
} from "@kinetiq/contracts";
import { describe, expect, it } from "vitest";
import { computeLoad } from "./load.js";
import { TEST_TOLERANCE } from "./params/v1.js";
import {
  scoreDay,
  type ScoreDataset,
  type ScoreDayActivity,
  type ScoreDayHrRow,
  type ScoreDayMetricsRow,
  type ScoreDayRecord,
  type ScoreDaySleepRow,
  type ScoreDayStressRow,
} from "./score-day.js";
import { targetStrain } from "./target-strain.js";
import type { HrSample, ProfileInput } from "./types.js";

const MIN = 60_000;
const DAY_MS = 86_400_000;
const D = "2026-12-11";

const shift = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
/** Thời điểm `HH:mm` giờ Việt Nam của ngày `date`. */
const at = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);

/** Người dùng mẫu Spec §13: nam, 38 tuổi, HRmax 184 đặt trên Garmin. */
const profile: ProfileInput = { birthYear: 1988, sex: "male", sleepNeedBaseMin: null, hrMaxBpm: 184, hrZoneFloorsBpm: null };

// Nền Spec §13 dựng bằng 28 giá trị, nửa thấp nửa cao: trung vị = μ, MAD = d, σ = 1,4826 × d.
const half = (sigma: number) => sigma / 1.4826;
const baselineValue = (mu: number, sigma: number, i: number) => (i % 2 === 0 ? mu - half(sigma) : mu + half(sigma));

interface DayPlan {
  /** Phút ngủ thực của đêm kết thúc sáng ngày đó; `null` là không có bản `sleeps`. */
  asleepMin?: number | null;
  hrvNightMs?: number | null;
  restingHrBpm?: number | null;
  respirationBrpm?: number | null;
  /** Phút ngủ trưa Garmin ghi cho ngày lịch này. */
  napMin?: number;
  /** Đoạn nhịp tim cao `[phút từ giờ dậy, số phút, nhịp]`; nền 60 nhịp/phút. */
  efforts?: readonly (readonly [number, number, number])[];
  activities?: readonly ScoreDayActivity[];
  /** Mẫu mỗi bao nhiêu phút (mặc định 2, như Garmin). */
  sampleEveryMin?: number;
}

/**
 * Bộ dữ liệu 35 ngày (D − 34 … D): dậy 06:00, đi ngủ 22:30, đêm ngủ thực 480 phút (đủ nhu cầu 450 nên
 * không có nợ ngủ), HRV, nhịp nghỉ, nhịp thở xen kẽ quanh nền §13. `plan` ghi đè từng ngày.
 */
function dataset(plan: Record<string, DayPlan> = {}, firstOffset = -34): ScoreDataset {
  const sleeps: ScoreDaySleepRow[] = [];
  const metrics: ScoreDayMetricsRow[] = [];
  const hrDays: ScoreDayHrRow[] = [];
  for (let k = firstOffset; k <= 0; k += 1) {
    const date = shift(D, k);
    const p = plan[date] ?? {};
    const i = k + 100;
    const asleepMin = p.asleepMin === undefined ? 480 : p.asleepMin;
    if (asleepMin !== null) {
      sleeps.push({
        date,
        sleepStart: at(shift(date, -1), "22:30"),
        sleepEnd: at(date, "06:00"),
        asleepMin,
        stageMin: { deep: 90, light: asleepMin - 210, rem: 100, awake: 20 },
        awakeCount: 2,
        respirationBrpm: p.respirationBrpm === undefined ? baselineValue(14.6, 0.4, i) : p.respirationBrpm,
        spo2SleepAvgPct: 96,
        vendorSleepScore: 80,
        napMin: p.napMin ?? 0,
      });
    }
    metrics.push({
      date,
      hrvNightMs: p.hrvNightMs === undefined ? Math.exp(baselineValue(Math.log(58), 0.1, i)) : p.hrvNightMs,
      restingHrBpm: p.restingHrBpm === undefined ? baselineValue(54, 2, i) : p.restingHrBpm,
      napMin: null,
    });
    const start = at(date, "06:00");
    const end = at(date, "22:30");
    const every = p.sampleEveryMin ?? 2;
    const samples: HrSample[] = [];
    for (let m = 0; m < (end.getTime() - start.getTime()) / MIN; m += every) {
      const effort = (p.efforts ?? []).find(([from, len]) => m >= from && m < from + len);
      samples.push({ ts: new Date(start.getTime() + m * MIN), bpm: effort ? effort[2] : 60 });
    }
    hrDays.push({ date, window: { start, end }, samples, activities: p.activities ?? [] });
  }
  return { profile, bodyWeightKg: null, sleeps, metrics, hrDays, dailyMaxHr: [] };
}

function activity(id: string, type: string, name: string, start: Date, minutes: number): ScoreDayActivity {
  return { id, type, name, start, durationSec: minutes * 60, avgHrBpm: null, hrZoneSec: null, strengthSets: [] };
}

const record = <K extends ScoreDayRecord["kind"]>(records: readonly ScoreDayRecord[], kind: K) =>
  records.find((r): r is Extract<ScoreDayRecord, { kind: K }> => r.kind === kind);

/** Ngày D theo test vector §13: HRV 61, nhịp nghỉ 53, nhịp thở 14,5, Giấc ngủ 92%, chạy 45 phút nhịp 150, đi bộ 60 phút nhịp 97. */
const vectorPlan: Record<string, DayPlan> = {
  [D]: {
    asleepMin: 414,
    hrvNightMs: 61,
    restingHrBpm: 53,
    respirationBrpm: 14.5,
    sampleEveryMin: 1,
    efforts: [
      [60, 45, 150],
      [660, 60, 97],
    ],
    activities: [
      activity("run-1", "running", "Chạy buổi sáng", at(D, "07:00"), 45),
      activity("walk-1", "walking", "Đi bộ chiều", at(D, "17:00"), 60),
    ],
  },
};

describe("scoreDay: test vector Spec §13 trên bộ dữ liệu 35 ngày", () => {
  const result = scoreDay({ ...dataset(vectorPlan), date: D });

  it("ghi đủ ba bản ghi Hồi phục, Giấc ngủ, Strain, nền 28 ngày nên confidence full", () => {
    expect(result.records.map((r) => r.kind).sort()).toEqual(["readiness", "recovery", "sleep", "strain", "training_status"]);
    for (const r of result.records) expect(r.confidence).toBe("full");
  });

  it("Giấc ngủ 414 / 450 = 92%; Hồi phục 75,7 → 76%, dải xanh", () => {
    const sleep = record(result.records, "sleep")!;
    expect(sleep.value).toBeCloseTo(92, 9);
    expect(sleep.components.need.totalMin).toBeCloseTo(450, 9);
    const recovery = record(result.records, "recovery")!;
    expect(Math.abs(recovery.value! - 75.7)).toBeLessThanOrEqual(TEST_TOLERANCE.recovery);
    expect(Math.round(recovery.value!)).toBe(76);
    expect(recovery.components.band).toBe("green");
    expect(recovery.components.cap).toBeNull();
  });

  it("Strain ngày 11,0 (11,046), buổi chạy 9,8; không cộng Strain các buổi", () => {
    const strain = record(result.records, "strain")!;
    expect(Math.abs(strain.value! - 11.046)).toBeLessThanOrEqual(TEST_TOLERANCE.strain);
    expect(strain.components.trimp).toBeCloseTo(111.77, 1);
    const run = strain.components.activities.find((a) => a.activityId === "run-1")!;
    expect(Math.abs(run.strain - 9.79)).toBeLessThanOrEqual(TEST_TOLERANCE.strain);
    expect(run).toMatchObject({ type: "running", name: "Chạy buổi sáng", durationMin: 45 });
    expect(run.startAt).toBe("2026-12-11T00:00:00.000Z");
  });

  it("tải 7/28 từ chuỗi TRIMP liền từ ngày có dữ liệu đầu tiên (D − 34 … D) và Strain mục tiêu từ Hồi phục và ACWR", () => {
    const strain = record(result.records, "strain")!;
    const load = computeLoad([...Array<number>(34).fill(0), strain.components.trimp!])!;
    expect(strain.components.load).toEqual({
      acute: load.acute,
      chronic: load.chronic,
      acwr: load.acwr,
      diffPct: load.diffPct,
      band: load.band,
    });
    const recovery = record(result.records, "recovery")!;
    const target = targetStrain({ recovery: recovery.value, acwr: load.acwr, sickJournal: false, illnessSigns: false })!;
    expect(strain.components.target).toEqual({ min: target.range.min, max: target.range.max, cap: target.cap });
  });

  it("components đúng dạng Stored*ComponentsSchema của hợp đồng (không thừa khoá)", () => {
    const shapes = {
      recovery: StoredRecoveryComponentsSchema.strict(),
      sleep: StoredSleepComponentsSchema.strict(),
      strain: StoredStrainComponentsSchema.strict(),
      stress: StoredStressComponentsSchema.strict(),
      training_status: StoredTrainingStatusComponentsSchema.strict(),
      readiness: StoredReadinessComponentsSchema.strict(),
    };
    for (const r of result.records) expect(() => shapes[r.kind].parse(r.components)).not.toThrow();
  });

  it("dữ liệu ngoài cửa sổ [D − 31, D + 1] không đổi kết quả", () => {
    const longer = scoreDay({ ...dataset(vectorPlan, -60), date: D });
    // Trạng thái tập luyện đọc tới 112 ngày trước D nên không nằm trong phép so này; bộ dữ liệu này không có buổi tập
    // nào trước D nên chuỗi tải của Strain cũng không đổi.
    const withoutTraining = (r: typeof result) => JSON.stringify(r.records.filter((x) => x.kind !== "training_status"));
    expect(withoutTraining(longer)).toBe(withoutTraining(result));
  });
});

describe("scoreDay: test vector Giấc ngủ §13 (nhu cầu, nợ ngủ, giờ nên đi ngủ)", () => {
  // Strain D − 1 ≈ 14,2 (101 phút nhịp 150); ba đêm trước thiếu 55, 20, 0 phút so với nhu cầu của chính
  // đêm đó; đêm D ngủ thực 432 phút. Ngủ trưa ngày D 4,35 phút để nhu cầu tối nay đúng 500,3 phút như §13.
  const plan: Record<string, DayPlan> = {
    [shift(D, -3)]: { asleepMin: 450 },
    [shift(D, -2)]: { asleepMin: 430 },
    [shift(D, -1)]: { asleepMin: 405, sampleEveryMin: 1, efforts: [[120, 101, 150]] },
    [D]: { asleepMin: 432, napMin: 4.35 },
  };
  const result = scoreDay({ ...dataset(plan), date: D });
  const sleep = record(result.records, "sleep")!;

  it("Bù strain 16,8, Nợ ngủ 33,5, Nhu cầu 500,3 phút, Giấc ngủ 86,4 → 86% Tối ưu", () => {
    const need = sleep.components.need;
    expect(Math.abs(need.strainBonusMin - 16.8)).toBeLessThanOrEqual(TEST_TOLERANCE.minutes);
    expect(need.debtMin).toBeCloseTo(33.5, 9);
    expect(Math.abs(need.totalMin - 500.3)).toBeLessThanOrEqual(TEST_TOLERANCE.minutes);
    expect(Math.round(sleep.value!)).toBe(86);
    expect(sleep.components.band).toBe("optimal");
  });

  it("giờ nên đi ngủ tối nay 21:25 (giờ dậy mục tiêu 06:00 là trung vị 7 ngày)", () => {
    expect(sleep.components.bedtime).toBe("21:25");
  });
});

describe("scoreDay: giai đoạn hiệu chỉnh của nền HRV", () => {
  const withHrvNights = (n: number) => {
    const plan: Record<string, DayPlan> = {};
    for (let k = -34; k < -n; k += 1) plan[shift(D, k)] = { hrvNightMs: null };
    return { ...dataset(plan), date: D };
  };

  it("n = 6: không có bản ghi Hồi phục; Giấc ngủ và Strain vẫn ghi", () => {
    const kinds = scoreDay(withHrvNights(6)).records.map((r) => r.kind).sort();
    expect(kinds).toEqual(["sleep", "strain", "training_status"]);
  });

  it("n = 6: Giấc ngủ và Strain có điểm nhưng confidence null (nền còn đang học)", () => {
    const { records } = scoreDay(withHrvNights(6));
    for (const kind of ["sleep", "strain"] as const) {
      const r = record(records, kind)!;
      expect(r.value).not.toBeNull();
      expect(r.confidence).toBeNull();
    }
  });

  it("n = 10: Hồi phục provisional kèm cờ provisional; n = 14: full", () => {
    const provisional = record(scoreDay(withHrvNights(10)).records, "recovery")!;
    expect(provisional.confidence).toBe("provisional");
    expect(provisional.components.flags).toContain("provisional");
    expect(record(scoreDay(withHrvNights(14)).records, "recovery")!.confidence).toBe("full");
  });
});

describe("scoreDay: ca chưa có test chạy thật", () => {
  it.todo("thiếu HRV đêm qua (nền đã đủ 14 ngày): có bản ghi Hồi phục value null, confidence null, cờ missing_hrv; Giấc ngủ và Strain vẫn ghi confidence full");
  it.todo("giấc ngủ chính dưới 3 giờ: bản ghi Hồi phục value null, confidence null, cờ main_sleep_too_short");
  it.todo("không có bản sleeps ngày D: Hồi phục value null kèm cờ no_main_sleep, không có bản ghi Giấc ngủ; Strain tính từ 04:00");
  it.todo("thiếu HRV khi nền còn đang học (n < 7): vẫn ghi bản ghi Hồi phục null với cờ missing_hrv");
  it.todo("components của bản ghi Hồi phục null đúng StoredRecoveryComponentsSchema (band null, cap null)");
  it.todo("ngày không có mẫu nhịp tim lẫn buổi tập: không có bản ghi Strain, TRIMP ngày đó là 0 trong chuỗi tải");
  it.todo("chuỗi TRIMP bắt đầu từ ngày đầu tiên có dữ liệu, không thêm số 0 trước khi người dùng đeo");
  it.todo("thiếu HRmax hồ sơ và tuổi: HRmax là nhịp cao nhất 28 ngày từ dailyMaxHr, cờ default_profile_used");
  it.todo("thiếu nền nhịp nghỉ: Strain 0 kèm cờ strain_not_computable, vẫn ghi bản ghi Strain");
  it.todo("hai dấu hiệu sắp ốm: Hồi phục trần 40, Strain mục tiêu trần 8");
  it.todo("ngủ trưa ngày D − 1 (sleeps.nap_seconds hoặc daily_metrics.nap_seconds) trừ vào nhu cầu đêm D");
  it.todo("ngày sai dạng (2026-02-30): ném RangeError tiếng Việt");
});

describe("scoreDay: Căng thẳng (Spec §16)", () => {
  /** Đầu vào Căng thẳng của ngày D: giấc ngủ 22:30 → 06:00, cửa sổ thức 06:00 → 22:30, mẫu 2 phút nhịp `bpm`. */
  function stressRow(bpmAt: (t: Date) => number): ScoreDayStressRow {
    const sleepStart = at(shift(D, -1), "22:30");
    const sleepEnd = at(D, "06:00");
    const windowEnd = at(D, "22:30");
    const samples: HrSample[] = [];
    for (let t = sleepStart.getTime() - 6 * MIN; t <= windowEnd.getTime() + 6 * MIN; t += 2 * MIN) {
      samples.push({ ts: new Date(t), bpm: bpmAt(new Date(t)) });
    }
    return {
      date: D,
      window: { start: sleepEnd, end: windowEnd },
      samples,
      sleepWindows: [
        { start: sleepStart, end: sleepEnd },
        { start: at(D, "22:30"), end: at(shift(D, 1), "06:00") },
      ],
      mainSleep: { start: sleepStart, end: sleepEnd },
      activities: [],
    };
  }

  const resting = (t: Date) => (t < at(D, "06:00") ? 56 : 60);
  const withStress = (row: ScoreDayStressRow) => scoreDay({ ...dataset(), stressDays: [row], date: D });

  it("ghi thêm bản ghi stress sau strain; value là stress.avg, nền nhịp nghỉ và HRmax trùng Strain", () => {
    const result = withStress(stressRow(resting));
    expect(result.records.map((r) => r.kind)).toEqual(["recovery", "sleep", "strain", "stress", "training_status", "readiness"]);
    const stress = record(result.records, "stress")!;
    const strain = record(result.records, "strain")!;
    const strainRest = strain.components.components.find((c) => c.key === "hr_rest")!.value;
    const strainMax = strain.components.components.find((c) => c.key === "hr_max")!.value;
    expect(stress.components.hrRestBpm).toBe(strainRest);
    expect(stress.components.hrMaxBpm).toBe(strainMax);
    expect(stress.value).not.toBeNull();
    expect(stress.confidence).toBe("full");
    expect(stress.components.sleepAvg).not.toBeNull();
    expect(stress.components.sleepAvg!).toBeLessThan(stress.value!);
    expect(() => StoredStressComponentsSchema.strict().parse(stress.components)).not.toThrow();
  });

  it("không có đầu vào Căng thẳng, hoặc ngày không có mẫu nhịp tim: không ghi bản ghi stress", () => {
    expect(scoreDay({ ...dataset(), date: D }).records.some((r) => r.kind === "stress")).toBe(false);
    const empty = { ...stressRow(resting), samples: [] };
    expect(withStress(empty).records.some((r) => r.kind === "stress")).toBe(false);
  });

  it("chỉ có mẫu lúc ngủ và lề cửa sổ, không có mẫu nào trong cửa sổ thức: không ghi bản ghi stress", () => {
    const row = stressRow(resting);
    const { start, end } = row.window;
    const onlySleep = { ...row, samples: row.samples.filter((s) => s.ts < start || s.ts >= end) };
    expect(onlySleep.samples.length).toBeGreaterThan(0);
    expect(onlySleep.samples.some((s) => s.ts.getTime() >= start.getTime() - 5 * MIN && s.ts < start)).toBe(true);
    expect(withStress(onlySleep).records.some((r) => r.kind === "stress")).toBe(false);
    // Một mẫu duy nhất trong cửa sổ là đủ để có dòng.
    const one = { ...onlySleep, samples: [...onlySleep.samples, { ts: new Date(start.getTime() + 10 * MIN), bpm: 60 }] };
    expect(withStress(one).records.some((r) => r.kind === "stress")).toBe(true);
  });

  it("không đổi Hồi phục, Giấc ngủ, Strain so với khi không có Căng thẳng", () => {
    const without = scoreDay({ ...dataset(), date: D }).records;
    const withIt = withStress(stressRow(resting)).records.filter((r) => r.kind !== "stress");
    expect(JSON.stringify(withIt)).toBe(JSON.stringify(without));
  });

  it("nền nhịp nghỉ mới 7–13 ngày thì dòng stress mang cờ provisional, confidence provisional", () => {
    const short = scoreDay({ ...dataset({}, -9), stressDays: [stressRow(resting)], date: D });
    const stress = record(short.records, "stress")!;
    expect(stress.components.flags).toContain("provisional");
    expect(stress.confidence).toBe("provisional");
  });

  it("nền nhịp nghỉ mới 1–6 ngày đo: vẫn tính từ các ngày đã đo (trung vị), cùng nhịp nghỉ với Strain, gắn provisional", () => {
    for (const first of [-1, -3, -6]) {
      const data = dataset({}, first);
      const result = scoreDay({ ...data, stressDays: [stressRow(resting)], date: D });
      const stress = record(result.records, "stress")!;
      const measured = data.metrics.filter((m) => m.date < D).map((m) => m.restingHrBpm!).sort((x, y) => x - y);
      const median = measured.length % 2 === 1 ? measured[measured.length >> 1]! : (measured[measured.length / 2 - 1]! + measured[measured.length / 2]!) / 2;
      expect(stress.value).not.toBeNull();
      expect(stress.components.hrRestBpm).toBeCloseTo(median, 9);
      expect(stress.components.flags).toContain("provisional");
      expect(stress.components.flags).not.toContain("stress_not_computable");
      expect(stress.confidence).toBe("provisional");
    }
  });

  it("chưa có nhịp nghỉ nào để làm nền: value null kèm cờ stress_not_computable, confidence null", () => {
    const noRest = dataset({ [D]: { restingHrBpm: null } }, 0);
    const result = scoreDay({ ...noRest, stressDays: [stressRow(resting)], date: D });
    const stress = record(result.records, "stress")!;
    expect(stress.value).toBeNull();
    expect(stress.confidence).toBeNull();
    expect(stress.components.flags).toContain("stress_not_computable");
  });
});

describe("scoreDay: ACWR của Strain từ chuỗi TRIMP liền (Spec §7)", () => {
  // 200 ngày, buổi chạy có độ dài và nhịp khác nhau rải đều để TRIMP mỗi ngày khác nhau.
  const plan: Record<string, DayPlan> = {};
  for (let k = -199; k <= 0; k += 1) {
    if (k % 3 === 0) plan[shift(D, k)] = { efforts: [[60, 20 + (k % 7 === 0 ? 40 : 10) + Math.abs(k % 5), 120 + Math.abs(k % 4) * 10]] };
  }
  const long = dataset(plan, -199);
  const strainOf = (date: string, data: ScoreDataset = long) =>
    record(scoreDay({ ...data, date }).records, "strain")!.components;

  it("ACWR bằng chuỗi TRIMP cả ngày mà từng ngày đã lưu khi được tính ở ngày của nó, không lệch theo cửa sổ", () => {
    const dates = Array.from({ length: 60 }, (_, i) => shift(D, i - 59));
    const trimps = new Map<string, number>();
    for (let k = -199; k <= -60; k += 1) trimps.set(shift(D, k), strainOf(shift(D, k)).trimp!);
    for (const date of dates) trimps.set(date, strainOf(date).trimp!);
    for (const date of dates) {
      const chain: number[] = [];
      for (let k = -112; k <= 0; k += 1) chain.push(trimps.get(shift(date, k)) ?? Number.NaN);
      expect(chain.some(Number.isNaN)).toBe(false);
      const independent = computeLoad(chain)!;
      expect(strainOf(date).load!.acwr).toBeCloseTo(independent.acwr, 9);
    }
  });

  it("tính một ngày trên dữ liệu đọc vừa đủ cho cùng ACWR như trên dữ liệu dài hơn", () => {
    for (const k of [0, -1, -9, -20]) {
      const date = shift(D, k);
      const from = shift(date, -(112 + 28));
      const within = <T extends { date: string }>(rows: readonly T[]) => rows.filter((r) => r.date >= from && r.date <= shift(date, 1));
      const needed: ScoreDataset = {
        ...long,
        sleeps: within(long.sleeps),
        metrics: within(long.metrics),
        hrDays: within(long.hrDays),
        dailyMaxHr: within(long.dailyMaxHr),
      };
      const exact = scoreDay({ ...needed, date });
      const wide = scoreDay({ ...long, date });
      expect(JSON.stringify(record(exact.records, "strain")!.components.load)).toBe(
        JSON.stringify(record(wide.records, "strain")!.components.load),
      );
    }
  });

  it("không đổi điểm Strain, Hồi phục, Giấc ngủ so với khi chỉ có dữ liệu 32 ngày", () => {
    const short = dataset(plan, -34);
    const a = scoreDay({ ...short, date: D }).records.filter((r) => ["recovery", "sleep"].includes(r.kind));
    const b = scoreDay({ ...long, date: D }).records.filter((r) => ["recovery", "sleep"].includes(r.kind));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const sa = strainOf(D, short);
    const sb = strainOf(D);
    expect(sb.trimp).toBe(sa.trimp);
    expect(sb.components).toEqual(sa.components);
  });
});
