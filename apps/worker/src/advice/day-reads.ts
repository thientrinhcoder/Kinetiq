// Truy vấn dữ liệu của một ngày cho khuyến nghị và lời khuyên theo khung giờ, dùng chung giữa API (`GET /api/today`)
// và worker (sinh lời khuyên buổi sáng) để hai nơi có cùng `facts`. Mọi truy vấn chạy trên `tx` của `withUserContext`
// (RLS) và lọc theo mã người dùng, nên Admin cũng chỉ nhận dữ liệu của chính mình.
import {
  DEFAULT_TRAINING_GOAL,
  DEFAULT_WEEKLY_INTENSITY_GOAL_MIN,
  TRAINING_GOALS,
  type TrainingGoal,
} from "@kinetiq/contracts";
import { activities, dailyMetrics, fitnessMetrics, profiles, readLatestBody, scores, sleeps, type UserTransaction } from "@kinetiq/db";
import type { ChecklistSession, Vo2MaxMeasure, ZoneSecondsRow } from "@kinetiq/scoring";
import { vietnamDayBounds } from "@kinetiq/sources";
import { and, asc, between, desc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import { localDateOf } from "../schedule/slots.js";

/** Số đo theo ngày của người dùng (`daily_metrics`). */
export interface DailyMetricRow {
  date: string;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  steps: number | null;
  /** Calo tiêu hao cả ngày và phần vận động, kcal. */
  caloriesTotal: number | null;
  caloriesActive: number | null;
  /** Nhịp tim thấp nhất và cao nhất trong ngày, bpm. */
  minHrBpm: number | null;
  maxHrBpm: number | null;
  /** SpO2 trung bình khi ngủ, % (cảnh báo `spo2_low`, Spec §9); vắng ở dòng đọc trước khi có cột này. */
  spo2SleepAvgPct?: number | null;
}

/** Giấc ngủ chính của đêm (`sleeps`). */
export interface SleepRow {
  date: string;
  asleepSeconds: number;
  respirationBrpm: number | null;
}

/** Dòng `activities` của một ngày giờ Việt Nam, dùng khi ngày chưa có điểm Strain. */
export interface ActivityRow {
  sourceActivityId: string;
  activityType: string;
  name: string | null;
  startAt: Date;
  durationSeconds: number;
}

export function readScoreRows(tx: UserTransaction, userId: string, date: string) {
  return tx
    .select({
      kind: scores.kind,
      value: scores.value,
      confidence: scores.confidence,
      algoVersion: scores.algoVersion,
      components: scores.components,
    })
    .from(scores)
    .where(and(eq(scores.userId, userId), eq(scores.scoreDate, date)));
}

/** Strain đã lưu trong `[from, to]` theo ngày, chỉ phiên bản công thức `algoVersion`. */
export async function readStrainByDate(
  tx: UserTransaction,
  userId: string,
  from: string,
  to: string,
  algoVersion: string,
): Promise<Map<string, number>> {
  const rows = await tx
    .select({ date: scores.scoreDate, value: scores.value })
    .from(scores)
    .where(
      and(
        eq(scores.userId, userId),
        eq(scores.kind, "strain"),
        eq(scores.algoVersion, algoVersion),
        between(scores.scoreDate, from, to),
      ),
    );
  const out = new Map<string, number>();
  for (const row of rows) if (row.value !== null) out.set(row.date, row.value);
  return out;
}

export function readDailyMetrics(tx: UserTransaction, userId: string, from: string, to: string): Promise<DailyMetricRow[]> {
  return tx
    .select({
      date: dailyMetrics.metricDate,
      hrvNightMs: dailyMetrics.hrvNightAvgMs,
      restingHrBpm: dailyMetrics.restingHrBpm,
      steps: dailyMetrics.steps,
      stressAvg: dailyMetrics.stressAvg,
      stressQualifier: dailyMetrics.stressQualifier,
      caloriesTotal: dailyMetrics.kcalTotal,
      caloriesActive: dailyMetrics.kcalActive,
      minHrBpm: dailyMetrics.minHrBpm,
      maxHrBpm: dailyMetrics.maxHrBpm,
      spo2SleepAvgPct: dailyMetrics.spo2SleepAvgPct,
    })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), between(dailyMetrics.metricDate, from, to)));
}

export function readSleeps(tx: UserTransaction, userId: string, from: string, to: string): Promise<SleepRow[]> {
  return tx
    .select({
      date: sleeps.sleepDate,
      asleepSeconds: sleeps.asleepSeconds,
      respirationBrpm: sleeps.avgRespirationBrpm,
    })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), between(sleeps.sleepDate, from, to)));
}

/** Cân nặng mới nhất không sau `date`, của Garmin hoặc lần khám tự nhập (trùng ngày thì lần khám). */
export async function readWeightKg(tx: UserTransaction, userId: string, date: string): Promise<number | null> {
  return (await readLatestBody(tx, userId, date)).weightKg?.value ?? null;
}

/** Buổi tập của ngày giờ Việt Nam `date`, sắp theo giờ bắt đầu. */
export function readDayActivities(tx: UserTransaction, userId: string, date: string): Promise<ActivityRow[]> {
  const { start, end } = vietnamDayBounds({ from: date, to: date });
  return tx
    .select({
      sourceActivityId: activities.sourceActivityId,
      activityType: activities.activityType,
      name: activities.name,
      startAt: activities.startAt,
      durationSeconds: activities.durationSeconds,
    })
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.startAt, start), lt(activities.startAt, end)))
    .orderBy(asc(activities.startAt));
}

/**
 * Môn tập nhiều nhất trong `[from, to]` (ngày giờ Việt Nam): nhiều buổi nhất, hòa thì tổng thời lượng
 * dài hơn, hòa nữa thì theo tên loại, để cùng dữ liệu cho cùng kết quả.
 */
export async function readTopSport(tx: UserTransaction, userId: string, from: string, to: string): Promise<string | null> {
  const { start } = vietnamDayBounds({ from, to: from });
  const { end } = vietnamDayBounds({ from: to, to });
  const [row] = await tx
    .select({ type: activities.activityType })
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.startAt, start), lt(activities.startAt, end)))
    .groupBy(activities.activityType)
    .orderBy(desc(sql`count(*)`), desc(sql`sum(${activities.durationSeconds})`), asc(activities.activityType))
    .limit(1);
  return row?.type ?? null;
}

/**
 * Buổi tập kèm số giây năm vùng tim (`activities.hr_zone_{1..5}_seconds`), môn, giờ bắt đầu và thời lượng, cho phút
 * cường độ, bảng kiểm liều tập tuần và tổng kết tối.
 */
export interface ActivityZoneRow {
  sourceActivityId: string;
  /** Ngày bắt đầu buổi, `YYYY-MM-DD` giờ Việt Nam. */
  date: string;
  zoneSeconds: ZoneSecondsRow;
  /** Mã môn của nguồn, ví dụ `strength_training`. */
  activityType: string;
  startAt: Date;
  durationSeconds: number;
}

/** Buổi tập dạng bảng kiểm liều tập (`trainingChecklist`) của `@kinetiq/scoring`. */
export const checklistSessionOf = (
  row: Pick<ActivityZoneRow, "date" | "zoneSeconds" | "activityType" | "startAt" | "durationSeconds">,
): ChecklistSession => ({
  date: row.date,
  activityType: row.activityType,
  startMs: row.startAt.getTime(),
  durationSec: row.durationSeconds,
  zoneSeconds: row.zoneSeconds,
});

/** Buổi tập bắt đầu trong các ngày giờ Việt Nam `[from, to]`, kèm số giây vùng tim, sắp theo giờ bắt đầu. */
export async function readActivityZones(tx: UserTransaction, userId: string, from: string, to: string): Promise<ActivityZoneRow[]> {
  const { start } = vietnamDayBounds({ from, to: from });
  const { end } = vietnamDayBounds({ from: to, to });
  const rows = await tx
    .select({
      sourceActivityId: activities.sourceActivityId,
      activityType: activities.activityType,
      startAt: activities.startAt,
      durationSeconds: activities.durationSeconds,
      z1: activities.hrZone1Seconds,
      z2: activities.hrZone2Seconds,
      z3: activities.hrZone3Seconds,
      z4: activities.hrZone4Seconds,
      z5: activities.hrZone5Seconds,
    })
    .from(activities)
    .where(and(eq(activities.userId, userId), gte(activities.startAt, start), lt(activities.startAt, end)))
    .orderBy(asc(activities.startAt));
  return rows.map((r) => ({
    sourceActivityId: r.sourceActivityId,
    date: localDateOf(r.startAt),
    zoneSeconds: [r.z1, r.z2, r.z3, r.z4, r.z5],
    activityType: r.activityType,
    startAt: r.startAt,
    durationSeconds: r.durationSeconds,
  }));
}

/**
 * Giờ bắt đầu giấc ngủ chính của các đêm có `sleep_date` trong `[from, to]` (mọi nguồn), cho mục buổi nặng sát giờ ngủ
 * của bảng kiểm liều tập.
 */
export async function readSleepStarts(tx: UserTransaction, userId: string, from: string, to: string): Promise<Date[]> {
  const rows = await tx
    .select({ start: sleeps.sleepStart })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), between(sleeps.sleepDate, from, to)))
    .orderBy(asc(sleeps.sleepStart));
  return rows.map((r) => r.start);
}

/** Các lần đo VO2 max (chạy) của Garmin trong `[from, to]`, cũ trước; ngày không có số thì không có dòng. */
export async function readVo2Max(tx: UserTransaction, userId: string, from: string, to: string): Promise<Vo2MaxMeasure[]> {
  const rows = await tx
    .select({ date: fitnessMetrics.metricDate, value: fitnessMetrics.vo2max })
    .from(fitnessMetrics)
    .where(and(eq(fitnessMetrics.userId, userId), between(fitnessMetrics.metricDate, from, to), isNotNull(fitnessMetrics.vo2max)))
    .orderBy(asc(fitnessMetrics.metricDate));
  return rows.flatMap((r) => (r.value === null ? [] : [{ date: r.date, value: r.value }]));
}

/** Phần hồ sơ cho phút cường độ và vùng tim: mục tiêu phút tuần (chưa đặt thì 150) và mục tiêu thể lực. */
export interface TrainingGoals {
  weeklyIntensityGoalMin: number;
  trainingGoal: TrainingGoal;
}

/** Mục tiêu phút cường độ tuần và mục tiêu thể lực của người dùng; chưa có dòng hồ sơ thì mặc định (150, Duy trì). */
export async function readTrainingGoals(tx: UserTransaction, userId: string): Promise<TrainingGoals> {
  const [row] = await tx
    .select({ goalMin: profiles.weeklyIntensityGoalMin, trainingGoal: profiles.trainingGoal })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  // Cột có CHECK theo đúng tập giá trị của hợp đồng; giá trị lạ (không thể có) thì dùng mặc định thay vì ném.
  const goal = row?.trainingGoal;
  return {
    weeklyIntensityGoalMin: row?.goalMin ?? DEFAULT_WEEKLY_INTENSITY_GOAL_MIN,
    trainingGoal: goal !== undefined && (TRAINING_GOALS as readonly string[]).includes(goal) ? (goal as TrainingGoal) : DEFAULT_TRAINING_GOAL,
  };
}
