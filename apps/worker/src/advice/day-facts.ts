// Dữ kiện của một ngày cho khuyến nghị (`recommend()`, Spec §10): một chỗ đọc duy nhất, dùng chung giữa màn Hôm nay
// của API và lời khuyên buổi sáng của worker, để bản đã lưu và bản API tính khi đọc có cùng `facts`.
import type { Recommendation, ScoreDay, TodayActivity } from "@kinetiq/contracts";
import { readSickDates, type UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION, pickAlgoVersion, recommend, type RecommendEnergyDay, type RecommendInput, type RecommendStressDay } from "@kinetiq/scoring";
import { pickTodayActivities } from "./day-activities.js";
import { shiftDate } from "./day-dates.js";
import {
  readActivityZones,
  readDailyMetrics,
  readDayActivities,
  readScoreRows,
  readSleeps,
  readStrainByDate,
  readTopSport,
  readSleepStarts,
  readTrainingGoals,
  readVo2Max,
  readWeightKg,
  type ActivityZoneRow,
  type DailyMetricRow,
  type SleepRow,
} from "./day-reads.js";
import { readDerivedDays, type DerivedDay } from "./derived-days.js";
import { mondayOf } from "./intensity-week.js";
import { buildRecommendInput } from "./recommend-input.js";
import { DATA_WINDOW_DAYS, inScoreDay, scoreDayFromStoredRows } from "./score-day.js";

/** Số ngày Strain đưa vào luật khuyến nghị (ngày xem và 6 ngày trước). */
const STRAIN_DAYS = 7;
/** Cửa sổ môn tập nhiều nhất: 28 ngày kết thúc ở ngày xem. */
const SPORT_DAYS = 28;
/** Cửa sổ VO2 max của bảng kiểm liều tập: 28 ngày kết thúc ở ngày xem (Spec §19.1). */
const VO2_DAYS = 28;
/**
 * Số ngày Căng thẳng trước `date` đưa vào luật thở chậm (Spec §10.6): nền 28 ngày của hôm qua cộng hôm qua, và 7 ngày
 * gần nhất cho khung giờ; 35 ngày phủ cả hai.
 */
export const STRESS_HISTORY_DAYS = 35;

/** Căng thẳng và Năng lượng tự tính quanh `date`, dạng `recommend()` đọc. */
export interface StressEnergyDays {
  /** `derived_days` của `[date − 35, date]` theo ngày. */
  derived: Map<string, DerivedDay>;
  /** Căng thẳng các ngày `[date − 35, date − 1]` có số (`avg` khác null). */
  stressDays: RecommendStressDay[];
  /** Năng lượng của `date`; `null` khi chưa tính. */
  energyDay: RecommendEnergyDay | null;
}

/** Đọc `derived_days` quanh `date` và tách phần luật §10.6 cần. */
export async function readStressEnergyDays(tx: UserTransaction, userId: string, date: string): Promise<StressEnergyDays> {
  const derived = await readDerivedDays(tx, userId, shiftDate(date, -STRESS_HISTORY_DAYS), date);
  const stressDays: RecommendStressDay[] = [];
  for (const [day, entry] of derived) {
    if (day >= date || entry.stress === null || entry.stress.avg === null) continue;
    stressDays.push({ date: day, avg: entry.stress.avg, durations: entry.stress.durations, series: entry.stress.series });
  }
  const energy = derived.get(date)?.energy ?? null;
  return { derived, stressDays, energyDay: energy === null ? null : { date: energy.date, series: energy.series } };
}

export interface DayFacts {
  date: string;
  /** `daily_metrics`, `sleeps` của `[date − 28, date]`. */
  metrics: DailyMetricRow[];
  sleeps: SleepRow[];
  scoreDay: ScoreDay;
  /** Hoạt động trong ngày, sắp theo giờ bắt đầu (như `TodayResponse.activities`). */
  activities: TodayActivity[];
  /**
   * Buổi tập kèm số giây vùng tim từ ngày trước Thứ Hai tới `date` (phút cường độ tuần; tổng kết tối ghép theo mã buổi,
   * kể cả buổi bắt đầu tối hôm trước mà Strain tính vào ngày này).
   */
  activityZones: ActivityZoneRow[];
  stressEnergy: StressEnergyDays;
  recommendInput: RecommendInput;
  recommendation: Recommendation;
}

/**
 * Đọc mọi dữ kiện của `date` cho khuyến nghị và chạy `recommend()`. Chạy trong transaction `tx` của `withUserContext`
 * nên mọi truy vấn cùng một ảnh chụp dữ liệu. Kết quả chỉ phụ thuộc dữ liệu đã lưu, không phụ thuộc giờ gọi.
 */
export async function readDayFacts(tx: UserTransaction, userId: string, date: string): Promise<DayFacts> {
  const rangeFrom = shiftDate(date, -DATA_WINDOW_DAYS);
  const scoreRows = await readScoreRows(tx, userId, date);
  const metrics = await readDailyMetrics(tx, userId, rangeFrom, date);
  const sleeps = await readSleeps(tx, userId, rangeFrom, date);
  const weightKg = await readWeightKg(tx, userId, date);

  // Số ngày có dữ liệu trong 28 ngày trước `date`, không tính chính ngày đó.
  const days = new Set<string>();
  for (const row of [...metrics, ...sleeps]) if (row.date >= rangeFrom && row.date < date) days.add(row.date);
  const scoreDay = scoreDayFromStoredRows(date, scoreRows, days.size);

  const version =
    pickAlgoVersion(new Set(scoreRows.filter(inScoreDay).map((row) => row.algoVersion)), ALGO_VERSION) ?? ALGO_VERSION;
  const previousStrain = await readStrainByDate(tx, userId, shiftDate(date, 1 - STRAIN_DAYS), shiftDate(date, -1), version);
  const dayActivities = scoreDay.strain.value === null ? await readDayActivities(tx, userId, date) : [];
  const activities = pickTodayActivities(scoreDay.strain, dayActivities);
  const topSport28d = await readTopSport(tx, userId, shiftDate(date, 1 - SPORT_DAYS), date);
  const stressEnergy = await readStressEnergyDays(tx, userId, date);
  const sickDates = await readSickDates(tx, userId, rangeFrom, date);
  const goals = await readTrainingGoals(tx, userId);
  const activityZones = await readActivityZones(tx, userId, shiftDate(mondayOf(date), -1), date);
  const sleepStarts = await readSleepStarts(tx, userId, mondayOf(date), shiftDate(date, 1));
  const vo2Max = await readVo2Max(tx, userId, shiftDate(date, 1 - VO2_DAYS), date);

  const recommendInput = buildRecommendInput({
    date,
    scoreDay,
    metrics,
    sleeps,
    previousStrain,
    weightKg,
    exerciseMinutesToday: activities.reduce((sum, a) => sum + a.durationMin, 0),
    topSport28d,
    stressDays: stressEnergy.stressDays,
    energyToday: stressEnergy.energyDay,
    sickDates,
    weekActivities: activityZones,
    sleepStarts,
    vo2Max,
    intensityGoalMin: goals.weeklyIntensityGoalMin,
    trainingGoal: goals.trainingGoal,
  });
  return {
    date,
    metrics,
    sleeps,
    scoreDay,
    activities,
    activityZones,
    stressEnergy,
    recommendInput,
    recommendation: recommend(recommendInput),
  };
}
