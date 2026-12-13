// Điểm của một ngày sinh lý D cho một người, từ dữ liệu chuẩn hoá đã đọc (hàm thuần, không I/O).
//
// Thứ tự tính (plan E3, Spec §4.1, §5.1, §6, §7):
//   1. Nền 28 ngày (ln HRV, nhịp nghỉ, nhịp thở) cho mọi ngày trong cửa sổ, từ `validateDay` từng ngày.
//   2. Strain từng ngày D − 31 … D (HRrest = μ nền nhịp nghỉ của ngày đó), trong đó có Strain D − 1 cho
//      bù strain.
//   3. Chuỗi nhu cầu ngủ từ đêm D − 31 tới đêm D: nợ ngủ của mỗi đêm dùng nhu cầu và ngủ thực của 3 đêm
//      trước nó, đêm đầu chuỗi không có nợ.
//   4. Giấc ngủ D → 5. Hồi phục D (nhận `sleepPct`) → 6. Strain D và từng buổi →
//   7. Tải 7/28 từ chuỗi TRIMP liền tới 112 ngày (`strain-load-series.ts`) → 8. Strain mục tiêu (Hồi phục, ACWR, dấu hiệu sắp ốm) → 9. Căng thẳng D →
//   10. Trạng thái tập luyện D (chuỗi tải riêng tới 112 ngày trước D, xem `training-status-day.ts`).
//   11. Sẵn sàng tập D (Hồi phục, Sleep Score, nợ ngủ, ACWR hôm trước, giờ hồi phục, căng thẳng hôm qua đã lưu).
//
// Hồi phục, Giấc ngủ, điểm Strain, Căng thẳng chỉ dùng dữ liệu trong `[D − 31, D + 1]`; chuỗi tải của Strain mục tiêu và
// Trạng thái tập luyện đọc tới 112 ngày trước D (cộng 28 ngày cho nền nhịp nghỉ), nên cùng dữ liệu cho cùng kết quả dù lớp gọi đọc khoảng rộng
// hơn (tính lại 1 ngày hay 28 ngày đều như nhau). Không dùng điểm đã lưu của ngày trước: nhu cầu ngủ các
// đêm trước tính lại từ dữ liệu. Ngoại lệ duy nhất là `stress.avg` của các ngày trước (`stressHistory`) cho căng thẳng
// hôm qua của Sẵn sàng tập, vì dựng lại 29 chuỗi căng thẳng trong mỗi lần tính một ngày là quá nặng.
//
// Quy tắc ghi: Hồi phục không tính được vì thiếu HRV, giấc ngủ chính dưới 3 giờ hoặc không có giấc ngủ
// chính thì vẫn có bản ghi `recovery` với `value` và `confidence` null, lý do ở `components.flags`; nền HRV
// n < 7 mà không có lý do nào trong ba lý do đó thì không có bản ghi `recovery`. Không có giấc ngủ chính
// thì không có bản ghi `sleep`; ngày không có mẫu nhịp tim lẫn buổi tập thì không có bản ghi `strain`. Ngày không có mẫu nhịp tim nào trong cửa sổ thức của Căng thẳng (mẫu giấc ngủ và lề đọc thêm không tính) thì không có bản ghi `stress`.
// `confidence` là `provisional` khi điểm mang cờ `provisional` (nền 7–13), `null` khi nền HRV còn đang học
// (n < 7, chỉ Giấc ngủ và Strain có điểm lúc đó), còn lại `full`.
import { computeBaseline } from "./baseline.js";
import { byDay, dateOf, dayNumber } from "./day-index.js";
import { computeLoad } from "./load.js";
import { buildStrainTrimpSeries } from "./strain-load-series.js";
import { ALERTS, BASELINE } from "./params/v1.js";
import { computeRecovery, illnessSignsForDay, type RecoveryBaselines } from "./recovery.js";
import { bedtime, scoreSleep, sleepNeed, type NightTimes, type PreviousNightNeed, type SleepNeed } from "./sleep.js";
import { computeDayStrain, resolveHrMax } from "./strain.js";
import { computeDayStress, type StressPoint, type StressDurationKey } from "./stress.js";
import { scoreReadinessDay, type ScoreDayStressAvg, type StoredReadinessComponents } from "./readiness-day.js";
import { scoreTrainingStatusDay, type StoredTrainingStatusComponents } from "./training-status-day.js";
import type { Vo2MaxMeasure } from "./training-status.js";
import { targetStrain } from "./target-strain.js";
import type {
  ActivityInput,
  BaselineValue,
  DayHrInput,
  HrSample,
  LoadBand,
  LocalDate,
  NightInput,
  ProfileInput,
  RecoveryResult,
  ScoreComponent,
  ScoreFlag,
  SleepResult,
  StrainResult,
} from "./types.js";
import { validateDay, type DayValidationResult } from "./validate.js";

/** Số ngày trước D mà điểm ngày D đọc tới: nền 28 ngày, nợ ngủ 3 đêm. */
export const SCORE_DAY_LOOKBACK_DAYS = 31;

/** Giấc ngủ chính Garmin chọn của ngày (bản `sleeps` có `sleep_date = date`). */
export interface ScoreDaySleepRow {
  date: LocalDate;
  sleepStart: Date;
  sleepEnd: Date;
  asleepMin: number;
  stageMin: NightInput["stageMin"];
  awakeCount: number | null;
  respirationBrpm: number | null;
  spo2SleepAvgPct: number | null;
  vendorSleepScore: number | null;
  /** Phút ngủ trưa Garmin ghi cho ngày lịch này (`sleeps.nap_seconds` / 60). */
  napMin: number | null;
}

/** Số đo theo ngày (`daily_metrics`). */
export interface ScoreDayMetricsRow {
  date: LocalDate;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  /** HRV Status của nguồn cho đêm kết thúc ở ngày này (`BALANCED`, `UNBALANCED`, `LOW`, `POOR`); thiếu thì null. */
  hrvStatus?: string | null;
  /** Phút ngủ trưa của ngày không có giấc ngủ chính (`daily_metrics.nap_seconds` / 60). */
  napMin: number | null;
}

/** Buổi tập kèm tên hiển thị. `id` là mã ổn định của buổi tập (mã phía nguồn). */
export interface ScoreDayActivity extends ActivityInput {
  name: string | null;
}

/** Cửa sổ Strain `[dậy D, ngủ đêm D)`, mẫu nhịp tim đã gộp và buổi tập chính của ngày. */
export interface ScoreDayHrRow extends DayHrInput {
  activities: readonly ScoreDayActivity[];
  /**
   * Buổi phụ của ngày: buổi chồng giờ với một buổi chính (bấm giờ thủ công chạy song song với buổi tập, bản ghi của
   * thiết bị thứ hai). Không vào Strain; Trạng thái tập luyện cộng cả chúng vì Garmin tính Training Load riêng từng buổi.
   */
  otherActivities?: readonly ScoreDayActivity[];
}

/** Nhịp cao nhất (30–230) của các mẫu trong ngày lịch, cho dự phòng HRmax 28 ngày. */
export interface ScoreDayMaxHr {
  date: LocalDate;
  bpm: number;
}

/**
 * Đầu vào Căng thẳng của một ngày sinh lý, lớp gọi đã cắt sẵn (Spec §16): cùng cửa sổ với Strain nhưng mẫu
 * nhịp tim phủ thêm ±5 phút ở hai mép (làm mượt) và cả giấc ngủ chính đêm trước (cho `sleep_avg`); hoạt động
 * gồm mọi buổi (không chỉ buổi chính) bắt đầu trong 6 giờ trước cửa sổ.
 */
export interface ScoreDayStressRow {
  date: LocalDate;
  window: { start: Date; end: Date };
  samples: readonly HrSample[];
  /** Giấc ngủ chính ngày D (đêm trước, kết thúc ở đầu cửa sổ) và ngày D + 1 (đêm sau); mẫu trong đó bị bỏ. */
  sleepWindows: readonly { start: Date; end: Date }[];
  mainSleep: { start: Date; end: Date } | null;
  activities: readonly { start: Date; end: Date }[];
}

function hasSampleInWindow(row: ScoreDayStressRow): boolean {
  const from = row.window.start.getTime();
  const to = row.window.end.getTime();
  return row.samples.some((sample) => {
    const t = sample.ts.getTime();
    return t >= from && t < to;
  });
}

/** Dữ liệu đã đọc của một người; nên phủ `[D − 31, D + 1]` của mọi ngày cần tính. */
export interface ScoreDataset {
  profile: ProfileInput;
  /** Cân nặng cho bài không tạ; chưa có nguồn thì `null`. */
  bodyWeightKg: number | null;
  sleeps: readonly ScoreDaySleepRow[];
  metrics: readonly ScoreDayMetricsRow[];
  hrDays: readonly ScoreDayHrRow[];
  dailyMaxHr: readonly ScoreDayMaxHr[];
  /** Đầu vào Căng thẳng theo ngày; thiếu hoặc không có ngày đó thì không ghi dòng `stress`. */
  stressDays?: readonly ScoreDayStressRow[];
  /** Các lần đo VO2 max (ml/kg/phút) quanh ngày tính; thiếu thì xu hướng "không rõ". */
  vo2Max?: readonly Vo2MaxMeasure[];
  /**
   * `stress.avg` đã lưu của các ngày trước D (khoảng 29 ngày), cho căng thẳng hôm qua của Sẵn sàng tập. Thiếu hoặc
   * không có ngày D − 1 thì bỏ thành phần đó. `recomputeScores` bổ sung điểm vừa tính của các ngày nhỏ hơn.
   */
  stressHistory?: readonly ScoreDayStressAvg[];
}

export interface ScoreDayInput extends ScoreDataset {
  date: LocalDate;
}

export type ScoreConfidence = "provisional" | "full";

/** `components` của dòng `recovery` (khớp `RecoveryScoreDetail` bỏ `value`, `confidence`). */
export interface StoredRecoveryComponents {
  band: RecoveryResult["band"];
  cap: number | null;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

/** `components` của dòng `sleep` (khớp `SleepScoreDetail` bỏ `value`, `confidence`). */
export interface StoredSleepComponents {
  band: SleepResult["band"];
  need: { totalMin: number; baseMin: number; strainBonusMin: number; debtMin: number; napDeductionMin: number };
  secondary: SleepResult["secondary"];
  /** Giờ nên đi ngủ tối nay `HH:mm` giờ Việt Nam; `null` khi chưa có giờ dậy nào. */
  bedtime: string | null;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

export interface StoredStrainActivity {
  activityId: string;
  type: string;
  name: string | null;
  /** ISO 8601 UTC. */
  startAt: string;
  durationMin: number;
  trimp: number;
  strain: number;
  muscularLoadKg: number;
}

/** `components` của dòng `strain` (khớp `StrainScoreDetail` bỏ `value`, `confidence`). */
export interface StoredStrainComponents {
  trimp: number | null;
  activities: StoredStrainActivity[];
  target: { min: number; max: number; cap: number | null } | null;
  load: { acute: number; chronic: number; acwr: number; diffPct: number; band: LoadBand } | null;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

/** `components` của dòng `stress`; `value` của dòng là `stress.avg` (Spec §16.2). */
export interface StoredStressComponents {
  /** `stress.max`: trung bình trượt 30 phút lớn nhất. */
  max: number | null;
  /** `stress.sleep_avg`: căng thẳng khi ngủ, báo riêng, không gộp vào `value`. */
  sleepAvg: number | null;
  /** Giây theo dải; `uncategorized` là phần cửa sổ không có mẫu nào xếp dải. */
  durationSec: Record<StressDurationKey, number>;
  coverage: number;
  scoredSamples: number;
  hrRestBpm: number | null;
  hrMaxBpm: number | null;
  /** S(t) mỗi 10 phút trong cửa sổ thức, tăng dần theo `ts`. */
  series: StressPoint[];
  flags: ScoreFlag[];
}

interface RecordBase {
  /** Số thực, không làm tròn; `null` khi ngày có bản ghi nhưng không tính được điểm. */
  value: number | null;
  /** `null` khi không có điểm hoặc nền HRV còn đang học (n < 7). */
  confidence: ScoreConfidence | null;
}

export type ScoreDayRecord =
  | (RecordBase & { kind: "recovery"; components: StoredRecoveryComponents })
  | (RecordBase & { kind: "sleep"; components: StoredSleepComponents })
  | (RecordBase & { kind: "strain"; components: StoredStrainComponents })
  | (RecordBase & { kind: "stress"; components: StoredStressComponents })
  | (RecordBase & { kind: "training_status"; components: StoredTrainingStatusComponents })
  | (RecordBase & { kind: "readiness"; components: StoredReadinessComponents });

export type { StoredReadinessComponents, StoredTrainingStatusComponents };

export type ScoreKind = ScoreDayRecord["kind"];

export interface ScoreDayResult {
  date: LocalDate;
  /** Tối đa sáu bản ghi, thứ tự `recovery`, `sleep`, `strain`, `stress`, `training_status`, `readiness`. */
  records: ScoreDayRecord[];
}

const confidenceOf = (flags: readonly ScoreFlag[]): ScoreConfidence =>
  flags.includes("provisional") ? "provisional" : "full";

/** Lý do Hồi phục không tính được mà người dùng cần thấy (Spec §3.1); có một trong ba thì ghi dòng null. */
const UNSCORED_FLAGS: readonly ScoreFlag[] = ["missing_hrv", "main_sleep_too_short", "no_main_sleep"];

interface DayStrain {
  result: StrainResult;
  /** Có mẫu nhịp tim hoặc buổi tập: ngày được ghi điểm Strain và vào chuỗi TRIMP. */
  hasData: boolean;
}

/** Điểm ngày `input.date`. Ném `RangeError` khi ngày sai dạng. */
export function scoreDay(input: ScoreDayInput): ScoreDayResult {
  const today = dayNumber(input.date);
  const lo = today - SCORE_DAY_LOOKBACK_DAYS;
  const sleeps = byDay(input.sleeps, lo, today + 1);
  const metrics = byDay(input.metrics, lo, today + 1);
  const hrDays = byDay(input.hrDays, lo, today);
  const maxHr = byDay(input.dailyMaxHr, lo, today);
  const { profile } = input;

  // 1. Hợp lệ từng ngày và giá trị vào nền.
  const validated = new Map<number, DayValidationResult>();
  for (let d = lo; d <= today; d += 1) {
    const sleep = sleeps.get(d) ?? null;
    const m = metrics.get(d) ?? null;
    validated.set(
      d,
      validateDay({
        mainSleep: sleep ? { asleepMin: sleep.asleepMin } : null,
        hrvNightMs: m?.hrvNightMs ?? null,
        restingHrBpm: m?.restingHrBpm ?? null,
        respirationBrpm: sleep?.respirationBrpm ?? null,
      }),
    );
  }
  const series = (pick: (v: DayValidationResult) => number | null): BaselineValue[] => {
    const out: BaselineValue[] = [];
    for (const [d, v] of validated) {
      const value = pick(v);
      if (value !== null) out.push({ date: dateOf(d), value });
    }
    return out;
  };
  const lnHrvValues = series((v) => v.baseline.lnHrv);
  const restingValues = series((v) => v.baseline.restingHr);
  const respirationValues = series((v) => v.baseline.respiration);
  const baselinesAt = (d: number): RecoveryBaselines => ({
    lnHrv: computeBaseline(lnHrvValues, dateOf(d), BASELINE.sigmaFloor.lnHrv),
    restingHr: computeBaseline(restingValues, dateOf(d), BASELINE.sigmaFloor.restingHr),
    respiration: computeBaseline(respirationValues, dateOf(d), BASELINE.sigmaFloor.respiration),
  });

  // 2. Strain từng ngày trong cửa sổ.
  const maxHr28d = (d: number): number | null => {
    let best: number | null = null;
    for (let k = d - BASELINE.windowDays; k < d; k += 1) {
      const bpm = maxHr.get(k)?.bpm;
      if (bpm !== undefined && Number.isFinite(bpm) && (best === null || bpm > best)) best = bpm;
    }
    return best;
  };
  const strains = new Map<number, DayStrain>();
  for (let d = lo; d <= today; d += 1) {
    const day = hrDays.get(d);
    if (!day) continue;
    const result = computeDayStrain({
      day,
      profile,
      hrRestBpm: computeBaseline(restingValues, dateOf(d), BASELINE.sigmaFloor.restingHr).mu,
      maxHr28dBpm: maxHr28d(d),
      bodyWeightKg: input.bodyWeightKg,
    });
    strains.set(d, { result, hasData: day.samples.length > 0 || day.activities.length > 0 });
  }
  const strainValue = (d: number): number | null => {
    const s = strains.get(d);
    return s?.hasData ? s.result.value : null;
  };

  // 3. Chuỗi nhu cầu ngủ. Ngủ trưa của ngày sinh lý trước đêm N trừ vào nhu cầu đêm N.
  const napOf = (d: number): number => {
    const sleep = sleeps.get(d);
    const nap = sleep ? sleep.napMin : (metrics.get(d)?.napMin ?? null);
    return nap !== null && Number.isFinite(nap) ? nap : 0;
  };
  const needs = new Map<number, SleepNeed>();
  const previousNights = (n: number): PreviousNightNeed[] => {
    const out: PreviousNightNeed[] = [];
    for (let k = n - 1; k >= n - 3 && needs.has(k); k -= 1) {
      out.push({ needMin: needs.get(k)!.needMin, asleepMin: sleeps.get(k)?.asleepMin ?? null });
    }
    return out;
  };
  for (let n = lo; n <= today; n += 1) {
    needs.set(
      n,
      sleepNeed({
        date: dateOf(n),
        profile,
        strainYesterday: strainValue(n - 1),
        previousNights: previousNights(n),
        napMin: napOf(n - 1),
      }),
    );
  }

  // 4. Giấc ngủ D.
  const mainSleep = sleeps.get(today) ?? null;
  const metricsToday = metrics.get(today) ?? null;
  const night: NightInput | null = mainSleep
    ? {
        date: input.date,
        sleepStart: mainSleep.sleepStart,
        sleepEnd: mainSleep.sleepEnd,
        asleepMin: mainSleep.asleepMin,
        stageMin: mainSleep.stageMin,
        awakeCount: mainSleep.awakeCount,
        hrvNightMs: metricsToday?.hrvNightMs ?? null,
        restingHrBpm: metricsToday?.restingHrBpm ?? null,
        respirationBrpm: mainSleep.respirationBrpm,
        spo2SleepAvgPct: mainSleep.spo2SleepAvgPct,
        napMin: napOf(today - 1),
        vendorSleepScore: mainSleep.vendorSleepScore,
      }
    : null;
  const previousNightTimes: NightTimes[] = [];
  for (let k = today - 1; k >= lo && previousNightTimes.length < 7; k -= 1) {
    const s = sleeps.get(k);
    if (s) previousNightTimes.push({ sleepStart: s.sleepStart, sleepEnd: s.sleepEnd });
  }
  const sleep = scoreSleep({
    date: input.date,
    night,
    profile,
    strainYesterday: strainValue(today - 1),
    previousNights: previousNights(today),
    previousNightTimes,
    napMin: napOf(today - 1),
  });

  // Giờ nên đi ngủ tối nay: nhu cầu đêm D + 1 với Strain hôm nay, nợ ngủ tính cả đêm D.
  const recentWakes: Date[] = [];
  for (let k = today; k >= lo && recentWakes.length < 7; k -= 1) {
    const s = sleeps.get(k);
    if (s) recentWakes.push(s.sleepEnd);
  }
  const tonight = bedtime({
    date: input.date,
    profile,
    expectedStrainToday: strainValue(today),
    previousNights: [
      { needMin: sleep.needMin, asleepMin: mainSleep?.asleepMin ?? null },
      ...previousNights(today).slice(0, 2),
    ],
    napMin: napOf(today),
    alarm: null,
    recentWakes,
  });

  // 5. Hồi phục D.
  const dayToday = validated.get(today)!;
  const baselines = baselinesAt(today);
  const recovery = computeRecovery({ day: dayToday, baselines, sleepPct: sleep.value });
  const hrvLearning = baselines.lnHrv.stage === "learning";
  const recoveryWritten = recovery.value !== null && !hrvLearning;
  const recoveryUnscored = !recoveryWritten && recovery.flags.some((flag) => UNSCORED_FLAGS.includes(flag));
  // Sleep, Strain tính khi nền HRV còn học thì chưa nói được độ tin cậy.
  const confidenceWhenScored = (flags: readonly ScoreFlag[]): ScoreConfidence | null =>
    hrvLearning ? null : confidenceOf(flags);

  // 6. Strain D. 7. Tải từ chuỗi TRIMP liền tới 112 ngày (Spec §7), không dựng từ cửa sổ 32 ngày của các bước trên.
  const strainToday = strains.get(today);
  const load = computeLoad(buildStrainTrimpSeries(input, today));

  // 8. Strain mục tiêu.
  const target = targetStrain({
    recovery: recoveryWritten ? recovery.value : null,
    acwr: load?.acwr ?? null,
    sickJournal: false,
    illnessSigns: illnessSignsForDay(dayToday, baselines).length >= ALERTS.illnessSigns.minSigns,
  });

  // 9. Căng thẳng D (Spec §16): cùng nền nhịp nghỉ và HRmax với Strain, ngưỡng vận động riêng.
  const stressRow = (input.stressDays ?? []).find((row) => row.date === input.date);
  // Chỉ mẫu trong cửa sổ thức mới tính: mẫu giấc ngủ đêm trước và lề ±5 phút không đủ để có dòng.
  const stress = stressRow && hasSampleInWindow(stressRow) ? stressOfDay(stressRow) : null;
  function stressOfDay(row: ScoreDayStressRow) {
    const rest = baselines.restingHr;
    const hrMax = resolveHrMax({ profile, date: input.date, maxHr28dBpm: maxHr28d(today) });
    const result = computeDayStress({
      samples: row.samples,
      hrRestBpm: rest.mu,
      hrMaxBpm: hrMax.bpm,
      window: row.window,
      sleepWindows: row.sleepWindows,
      activities: row.activities,
      mainSleep: row.mainSleep,
      hrRestProvisional: rest.stage !== "full",
    });
    return { result, hrRestBpm: rest.mu, hrMaxBpm: hrMax.bpm, flags: [...new Set([...hrMax.flags, ...result.flags])] };
  }

  const records: ScoreDayRecord[] = [];
  if (recoveryWritten) {
    records.push({
      kind: "recovery",
      value: recovery.value!,
      confidence: confidenceOf(recovery.flags),
      components: { band: recovery.band, cap: recovery.cap, components: recovery.components, flags: recovery.flags },
    });
  }
  if (recoveryUnscored) {
    records.push({
      kind: "recovery",
      value: null,
      confidence: null,
      components: { band: null, cap: null, components: recovery.components, flags: recovery.flags },
    });
  }
  if (sleep.value !== null) {
    records.push({
      kind: "sleep",
      value: sleep.value,
      confidence: confidenceWhenScored(sleep.flags),
      components: {
        band: sleep.band,
        need: { totalMin: sleep.needMin, ...sleep.needParts },
        secondary: sleep.secondary,
        bedtime: tonight,
        components: sleep.components,
        flags: sleep.flags,
      },
    });
  }
  if (strainToday?.hasData) {
    const day = hrDays.get(today)!;
    const { result } = strainToday;
    records.push({
      kind: "strain",
      value: result.value,
      confidence: confidenceWhenScored(result.flags),
      components: {
        trimp: result.trimp,
        activities: day.activities.map((a, i) => ({
          activityId: a.id,
          type: a.type,
          name: a.name,
          startAt: a.start.toISOString(),
          durationMin: a.durationSec / 60,
          trimp: result.activities[i]!.trimp,
          strain: result.activities[i]!.strain,
          muscularLoadKg: result.activities[i]!.muscularLoadKg,
        })),
        target: target ? { min: target.range.min, max: target.range.max, cap: target.cap } : null,
        load: load
          ? { acute: load.acute, chronic: load.chronic, acwr: load.acwr, diffPct: load.diffPct, band: load.band }
          : null,
        components: result.components,
        flags: result.flags,
      },
    });
  }
  if (stress) {
    const { result } = stress;
    records.push({
      kind: "stress",
      value: result.avg,
      confidence: result.avg === null ? null : confidenceOf(stress.flags),
      components: {
        max: result.max,
        sleepAvg: result.sleepAvg,
        durationSec: result.durationSec,
        coverage: result.coverage,
        scoredSamples: result.scoredSamples,
        hrRestBpm: stress.hrRestBpm,
        hrMaxBpm: stress.hrMaxBpm,
        series: result.series,
        flags: stress.flags,
      },
    });
  }
  // 10. Trạng thái tập luyện (Spec §19): chuỗi tải riêng, dài hơn cửa sổ của các điểm trên.
  const training = scoreTrainingStatusDay(input, today);
  if (training) {
    records.push({ kind: "training_status", value: training.value, confidence: training.confidence, components: training.components });
  }
  // 11. Sẵn sàng tập (Spec §20): cần Hồi phục đã ghi, Sleep Score Garmin, nợ ngủ, chuỗi tải và căng thẳng hôm qua đã lưu.
  const readiness = scoreReadinessDay(input, today, {
    recovery: recoveryWritten ? recovery.value : null,
    recoveryProvisional: recovery.flags.includes("provisional"),
    vendorSleepScore: mainSleep?.vendorSleepScore ?? null,
    sleepDebtMin: sleep.value !== null ? sleep.needParts.debtMin : null,
    wakeAt: mainSleep?.sleepEnd ?? null,
  });
  if (readiness) {
    records.push({ kind: "readiness", value: readiness.value, confidence: readiness.confidence, components: readiness.components });
  }
  return { date: input.date, records };
}
