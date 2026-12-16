import { recoveryZoneOf, type ScoreDay } from "@kinetiq/contracts";
import {
  ALERTS,
  BASELINE,
  computeBaseline,
  hadHardSessionOn,
  illnessSignsForDay,
  targetStrain,
  trainingChecklist,
  validateDay,
  type BaselineValue,
  type DayValidationResult,
  type RecommendEnergyDay,
  type RecommendInput,
  type RecommendStressDay,
  type Vo2MaxMeasure,
} from "@kinetiq/scoring";
import type { TrainingGoal } from "@kinetiq/contracts";
import { checklistSessionOf, type ActivityZoneRow, type DailyMetricRow, type SleepRow } from "./day-reads.js";
import { lastDays, shiftDate } from "./day-dates.js";
import { buildIntensityWeek } from "./intensity-week.js";

export interface RecommendSources {
  date: string;
  /** Điểm của `date` đã ghép từ `scores` (chưa làm tròn). */
  scoreDay: ScoreDay;
  /** `daily_metrics` và `sleeps` của 28 ngày trước `date` và của `date`. */
  metrics: readonly DailyMetricRow[];
  sleeps: readonly SleepRow[];
  /** Strain đã lưu của 6 ngày trước `date` theo ngày (ngày không có điểm thì không có khoá). */
  previousStrain: ReadonlyMap<string, number>;
  weightKg: number | null;
  /** Tổng thời lượng hoạt động của ngày, phút. */
  exerciseMinutesToday: number;
  topSport28d: string | null;
  /** Căng thẳng tự tính 35 ngày trước `date` (ngày có số), cho luật thở chậm §10.6. */
  stressDays: readonly RecommendStressDay[];
  /** Năng lượng tự tính của `date`, cho luật 14:00 §10.6; `null` khi chưa tính. */
  energyToday: RecommendEnergyDay | null;
  /**
   * Ngày có mục nhật ký "Ốm / mệt" trong 28 ngày trước `date` và chính `date`. Ngày ốm không vào nền (như lần tính điểm);
   * `date` ốm thì Strain mục tiêu trần 8. Thiếu thì coi như không có ngày ốm nào.
   */
  sickDates?: ReadonlySet<string>;
  /**
   * Buổi tập có số giây vùng tim, môn, giờ bắt đầu và thời lượng, phủ ít nhất hôm qua và Thứ Hai tới `date` (phút cường
   * độ tuần, bảng kiểm liều tập, buổi nặng hôm qua).
   */
  weekActivities: readonly Pick<ActivityZoneRow, "date" | "zoneSeconds" | "activityType" | "startAt" | "durationSeconds">[];
  /** Giờ bắt đầu giấc ngủ chính các đêm từ Thứ Hai tới `date` (buổi nặng sát giờ ngủ). */
  sleepStarts: readonly Date[];
  /** VO2 max Garmin của 28 ngày tới `date`. */
  vo2Max: readonly Vo2MaxMeasure[];
  /** Mục tiêu phút cường độ tuần trong hồ sơ (chưa đặt thì 150). */
  intensityGoalMin: number;
  /** Mục tiêu thể lực trong hồ sơ. */
  trainingGoal: TrainingGoal;
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * Đầu vào của `recommend()` dựng từ dữ liệu đã lưu: điểm, thành phần và Strain mục tiêu lấy từ `scores`;
 * nền, số đo 3 ngày và dấu hiệu ốm tính từ `daily_metrics`, `sleeps` bằng đúng hàm hợp lệ và nền của
 * `@kinetiq/scoring` (cùng kết quả với lần tính điểm). Điểm Hồi phục giữ nguyên số thực, `recommend()` tự
 * làm tròn khi xếp dải.
 */
export function buildRecommendInput(src: RecommendSources): RecommendInput {
  const { date, scoreDay } = src;
  const metricByDate = new Map(src.metrics.map((m) => [m.date, m]));
  const sleepByDate = new Map(src.sleeps.map((s) => [s.date, s]));

  const validated = new Map<string, DayValidationResult>();
  for (const day of lastDays(date, BASELINE.windowDays + 1)) {
    const metric = metricByDate.get(day);
    const sleep = sleepByDate.get(day);
    validated.set(
      day,
      validateDay({
        mainSleep: sleep ? { asleepMin: sleep.asleepSeconds / 60 } : null,
        hrvNightMs: metric?.hrvNightMs ?? null,
        restingHrBpm: metric?.restingHrBpm ?? null,
        respirationBrpm: sleep?.respirationBrpm ?? null,
        sick: src.sickDates?.has(day) === true,
      }),
    );
  }
  const series = (pick: (v: DayValidationResult) => number | null): BaselineValue[] => {
    const out: BaselineValue[] = [];
    for (const [day, v] of validated) {
      const value = pick(v);
      if (value !== null) out.push({ date: day, value });
    }
    return out;
  };
  const baselines = {
    lnHrv: computeBaseline(series((v) => v.baseline.lnHrv), date, BASELINE.sigmaFloor.lnHrv),
    restingHr: computeBaseline(series((v) => v.baseline.restingHr), date, BASELINE.sigmaFloor.restingHr),
    respiration: computeBaseline(series((v) => v.baseline.respiration), date, BASELINE.sigmaFloor.respiration),
  };
  const today = validated.get(date)!;
  const illnessSigns = illnessSignsForDay(today, baselines).length >= ALERTS.illnessSigns.minSigns;

  const { recovery, sleep, strain } = scoreDay;
  const hasSleep = sleep.value !== null;
  const load = strain.load === null ? null : { acwr: strain.load.acwr, band: strain.load.band };

  // Ngày chưa có điểm Strain thì dòng `scores` không mang Strain mục tiêu; tính lại bằng cùng hàm thuần. Ngày ghi ốm cũng
  // tính lại: dòng `scores` có thể được ghi trước khi người dùng ghi nhật ký, chưa kịp tính lại điểm.
  const sickJournal = src.sickDates?.has(date) === true;
  let target = strain.target;
  if ((target === null || sickJournal) && recovery.value !== null) {
    const t = targetStrain({ recovery: recovery.value, acwr: load?.acwr ?? null, sickJournal, illnessSigns });
    if (t) target = { min: t.range.min, max: t.range.max, cap: t.cap };
  }

  const intensityWeek = buildIntensityWeek(date, src.intensityGoalMin, src.weekActivities);
  const sessions = src.weekActivities.map(checklistSessionOf);

  return {
    date,
    recovery: recovery.value === null ? null : { value: recovery.value, zone: recoveryZoneOf(Math.round(recovery.value)) },
    sleepScore: sleep.value,
    hrvZ: recovery.components.find((c) => c.key === "hrv")?.z ?? null,
    baselines,
    recentReadings: lastDays(date, ALERTS.hrvLowStreak.days).map((day) => {
      const v = validated.get(day)!;
      return {
        date: day,
        hrvMs: v.hrvNightMs,
        restingHrBpm: v.restingHrBpm,
        respirationBrpm: v.respirationBrpm,
        spo2SleepAvgPct: metricByDate.get(day)?.spo2SleepAvgPct ?? null,
      };
    }),
    illnessSigns,
    sickJournal,
    strainLast7Days: lastDays(date, 7).map((day) => {
      if (day === date) return strain.value === null ? null : round1(strain.value);
      const stored = src.previousStrain.get(day);
      return stored === undefined ? null : round1(stored);
    }),
    load,
    target,
    sleepNeedMin: hasSleep ? sleep.need.totalMin : null,
    sleepDebtMin: hasSleep ? sleep.secondary.debtMin : null,
    sleepConsistency: hasSleep ? sleep.secondary.consistency : null,
    bedtime: sleep.bedtime,
    intensityWeek,
    trainingGoal: src.trainingGoal,
    checklist: trainingChecklist({
      goal: src.trainingGoal,
      date,
      intensityWeek,
      sessions,
      sleepStartsMs: src.sleepStarts.map((d) => d.getTime()),
      vo2Max: src.vo2Max,
    }),
    hardSessionYesterday: hadHardSessionOn(sessions, shiftDate(date, -1)),
    weightKg: src.weightKg,
    exerciseHoursToday: src.exerciseMinutesToday / 60,
    topSport28d: src.topSport28d,
    stressDays: src.stressDays,
    energyToday: src.energyToday,
  };
}
