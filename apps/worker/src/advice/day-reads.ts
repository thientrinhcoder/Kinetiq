// Truy vấn dữ liệu của một ngày cho khuyến nghị và lời khuyên theo khung giờ, dùng chung giữa API (`GET /api/today`)
// và worker (sinh lời khuyên buổi sáng) để hai nơi có cùng `facts`. Mọi truy vấn chạy trên `tx` của `withUserContext`
// (RLS) và lọc theo mã người dùng, nên Admin cũng chỉ nhận dữ liệu của chính mình.
import { activities, dailyMetrics, readLatestBody, scores, sleeps, type UserTransaction } from "@kinetiq/db";
import { vietnamDayBounds } from "@kinetiq/sources";
import { and, asc, between, desc, eq, gte, lt, sql } from "drizzle-orm";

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
  /** Phút cường độ vừa và mạnh của ngày, và mục tiêu tuần của Garmin. */
  intensityMinutesModerate: number | null;
  intensityMinutesVigorous: number | null;
  intensityMinutesGoal: number | null;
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
      intensityMinutesModerate: dailyMetrics.intensityMinutesModerate,
      intensityMinutesVigorous: dailyMetrics.intensityMinutesVigorous,
      intensityMinutesGoal: dailyMetrics.intensityMinutesGoal,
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
