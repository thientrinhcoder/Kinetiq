import {
  StoredRecoveryComponentsSchema,
  StoredSleepComponentsSchema,
  StoredStrainComponentsSchema,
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
  return { profile, bodyWeights: [], sleeps, metrics, hrDays, dailyMaxHr: [] };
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

describe("scoreDay: ngày ốm theo nhật ký (mục Ốm / mệt)", () => {
  const base = { ...dataset(vectorPlan), date: D };

  it("không có nhật ký: sickDates rỗng cho kết quả y hệt khi không truyền sickDates", () => {
    const without = scoreDay(base);
    const empty = scoreDay({ ...base, sickDates: new Set<string>() });
    expect(JSON.stringify(empty)).toBe(JSON.stringify(without));
  });

  it("ngày ốm sau D (D + 1) không đổi điểm của D", () => {
    const without = scoreDay(base);
    const later = scoreDay({ ...base, sickDates: new Set([shift(D, 1)]) });
    expect(JSON.stringify(later)).toBe(JSON.stringify(without));
  });

  it("D ốm: Hồi phục 75,7 bị trần 50, cờ cap_journal_sick; Strain mục tiêu trần 8, cận trên không vượt 8", () => {
    const { records } = scoreDay({ ...base, sickDates: new Set([D]) });
    const recovery = record(records, "recovery")!;
    expect(recovery.value).toBe(50);
    expect(recovery.components.cap).toBe(50);
    expect(recovery.components.flags).toContain("cap_journal_sick");
    const target = record(records, "strain")!.components.target!;
    expect(target.cap).toBe(8);
    expect(target.max).toBeLessThanOrEqual(8);
    expect(target.min).toBeLessThanOrEqual(8);
  });

  it("D ốm vẫn giữ Giấc ngủ và Strain ngày như khi không ốm", () => {
    const plain = scoreDay(base).records;
    const sick = scoreDay({ ...base, sickDates: new Set([D]) }).records;
    expect(record(sick, "sleep")).toEqual(record(plain, "sleep"));
    expect(record(sick, "strain")!.value).toBe(record(plain, "strain")!.value);
  });

  it("ngày ốm D − 3 (HRV 25, nhịp nghỉ 70, nhịp thở 19) không vào nền 28 ngày của D: điểm như khi ngày đó không có số đo", () => {
    const outlier = { hrvNightMs: 25, restingHrBpm: 70, respirationBrpm: 19 };
    const sickDay = shift(D, -3);
    const sick = scoreDay({ ...dataset({ ...vectorPlan, [sickDay]: outlier }), date: D, sickDates: new Set([sickDay]) });
    const missing = scoreDay({
      ...dataset({ ...vectorPlan, [sickDay]: { hrvNightMs: null, restingHrBpm: null, respirationBrpm: null } }),
      date: D,
    });
    const counted = scoreDay({ ...dataset({ ...vectorPlan, [sickDay]: outlier }), date: D });
    expect(record(sick.records, "recovery")).toEqual(record(missing.records, "recovery"));
    expect(record(counted.records, "recovery")!.value).not.toBe(record(sick.records, "recovery")!.value);
    expect(record(sick.records, "recovery")!.components.flags).not.toContain("cap_journal_sick");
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

describe("scoreDay: Căng thẳng hôm qua của Sẵn sàng tập (Spec §20.2)", () => {
  /** `stress.avg` của `derived_days` cho 20 ngày liền tới D − 1; ngày D − 1 thấp hẳn so với nền. */
  const stressHistory = Array.from({ length: 20 }, (_, i) => ({
    date: shift(D, i - 20),
    avg: i === 19 ? 12 : 30 + (i % 4),
    coverage: 1,
  }));
  const stressPart = (records: readonly ScoreDayRecord[]) =>
    record(records, "readiness")?.components.parts.find((p) => p.key === "stress");

  it("dùng stress.avg của D − 1 từ stressHistory làm thành phần căng thẳng", () => {
    const part = stressPart(scoreDay({ ...dataset(), stressHistory, date: D }).records);
    expect(part).toBeDefined();
    expect(part!.value).toBeLessThan(-1);
  });

  it("không có stressHistory, hoặc thiếu ngày D − 1: bỏ thành phần căng thẳng, không ném lỗi", () => {
    expect(stressPart(scoreDay({ ...dataset(), date: D }).records)).toBeUndefined();
    const missingYesterday = stressHistory.filter((h) => h.date !== shift(D, -1));
    expect(stressPart(scoreDay({ ...dataset(), stressHistory: missingYesterday, date: D }).records)).toBeUndefined();
  });

  it("không đổi Hồi phục, Giấc ngủ, Strain so với khi không có stressHistory", () => {
    const pick = (records: readonly ScoreDayRecord[]) =>
      JSON.stringify(records.filter((r) => r.kind === "recovery" || r.kind === "sleep" || r.kind === "strain"));
    const without = scoreDay({ ...dataset(), date: D }).records;
    const withIt = scoreDay({ ...dataset(), stressHistory, date: D }).records;
    expect(pick(withIt)).toBe(pick(without));
  });

  it("stressHistory chỉ có các ngày cũ hơn D − 1 thì không tạo thành phần căng thẳng", () => {
    const shifted = stressHistory.map((h) => ({ ...h, date: shift(h.date, -5) }));
    expect(stressPart(scoreDay({ ...dataset(), stressHistory: shifted, date: D }).records)).toBeUndefined();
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

  // 60 lần tính đầy đủ trên chuỗi 200 ngày: khoảng 2,5 giây trên máy dev, chậm gấp đôi trên runner CI hai nhân.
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
  }, 30_000);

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
