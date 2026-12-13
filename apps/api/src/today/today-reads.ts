import { activities, dailyMetrics, fitnessMetrics, rawPayloads, readLatestBody, scores, sleeps, type UserTransaction } from "@kinetiq/db";
import { vietnamDayBounds } from "@kinetiq/sources";
import { and, asc, between, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { BodyBatteryRow } from "./energy.js";
import type { ActivityRow } from "./today-activities.js";
import type { DailyMetricRow, FitnessAgeReading, SleepRow, Vo2MaxReading } from "./metric-tiles.js";

/*
 * Các truy vấn của tóm tắt ngày. Mọi truy vấn chạy trên `tx` của `withUserContext` (RLS) và lọc theo mã
 * người dùng, nên Admin cũng chỉ nhận dữ liệu của chính mình.
 */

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

/** VO2 max Garmin gần nhất có ngày không muộn hơn `date` (`fitness_metrics.vo2max`); `null` khi chưa có lần ước lượng nào. */
export async function readLatestVo2Max(tx: UserTransaction, userId: string, date: string): Promise<Vo2MaxReading | null> {
  const [row] = await tx
    .select({ date: fitnessMetrics.metricDate, value: fitnessMetrics.vo2max })
    .from(fitnessMetrics)
    .where(
      and(
        eq(fitnessMetrics.userId, userId),
        eq(fitnessMetrics.source, "garmin"),
        lte(fitnessMetrics.metricDate, date),
        sql`${fitnessMetrics.vo2max} is not null`,
      ),
    )
    .orderBy(desc(fitnessMetrics.metricDate))
    .limit(1);
  return row && row.value !== null ? { date: row.date, value: row.value } : null;
}

/** Tuổi thể lực Garmin gần nhất có ngày kéo không muộn hơn `date` (`fitness_metrics.fitness_age`). */
export async function readLatestFitnessAge(
  tx: UserTransaction,
  userId: string,
  date: string,
): Promise<FitnessAgeReading | null> {
  const [row] = await tx
    .select({
      date: fitnessMetrics.metricDate,
      fitnessAge: fitnessMetrics.fitnessAge,
      chronologicalAge: fitnessMetrics.chronologicalAge,
    })
    .from(fitnessMetrics)
    .where(
      and(
        eq(fitnessMetrics.userId, userId),
        eq(fitnessMetrics.source, "garmin"),
        lte(fitnessMetrics.metricDate, date),
        sql`${fitnessMetrics.fitnessAge} is not null`,
      ),
    )
    .orderBy(desc(fitnessMetrics.metricDate))
    .limit(1);
  if (!row || row.fitnessAge === null) return null;
  return { date: row.date, fitnessAge: row.fitnessAge, chronologicalAge: row.chronologicalAge };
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
    })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), between(dailyMetrics.metricDate, from, to)));
}

/**
 * Body Battery Garmin của đúng ngày `date` kèm thời điểm dữ liệu của dòng (`fetched_at` của bản thô,
 * dự phòng `updated_at`); `undefined` khi ngày chưa có dòng `daily_metrics`.
 */
export async function readBodyBattery(tx: UserTransaction, userId: string, date: string): Promise<BodyBatteryRow | undefined> {
  const [row] = await tx
    .select({
      latest: dailyMetrics.bodyBatteryLatest,
      max: dailyMetrics.bodyBatteryMax,
      min: dailyMetrics.bodyBatteryMin,
      fetchedAt: rawPayloads.fetchedAt,
      updatedAt: dailyMetrics.updatedAt,
    })
    .from(dailyMetrics)
    .leftJoin(rawPayloads, and(eq(rawPayloads.userId, dailyMetrics.userId), eq(rawPayloads.id, dailyMetrics.rawPayloadId)))
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.source, "garmin"), eq(dailyMetrics.metricDate, date)));
  if (!row) return undefined;
  return { latest: row.latest, max: row.max, min: row.min, fetchedAt: row.fetchedAt ?? row.updatedAt };
}

/**
 * Sleep Score Garmin (`sleeps.vendor_score`) của đêm thuộc ngày `date`; `undefined` khi ngày chưa có
 * dòng ngủ nguồn garmin, `null` khi dòng có nhưng Garmin không trả điểm.
 */
export async function readGarminSleepScore(tx: UserTransaction, userId: string, date: string): Promise<number | null | undefined> {
  const [row] = await tx
    .select({ vendorScore: sleeps.vendorScore })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), eq(sleeps.source, "garmin"), eq(sleeps.sleepDate, date)));
  return row?.vendorScore;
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
 * `updatedAt`: kết thúc lần đồng bộ thành công gần nhất của người dùng; chưa đồng bộ lần nào thì thời
 * điểm tạo dòng `daily_metrics` hoặc `sleeps` mới nhất; chưa có gì thì `null`.
 */
export async function readUpdatedAt(tx: UserTransaction, userId: string): Promise<Date | null> {
  const result = await tx.execute<{ last_sync: Date | string | null; last_row: Date | string | null }>(sql`
    select
      (select max(finished_at) from sync_runs where user_id = ${userId} and status = 'succeeded') as last_sync,
      greatest(
        (select max(created_at) from daily_metrics where user_id = ${userId}),
        (select max(created_at) from sleeps where user_id = ${userId})
      ) as last_row`);
  const row = result.rows[0];
  const picked = row?.last_sync ?? row?.last_row ?? null;
  return picked === null ? null : new Date(picked);
}

/** Body Battery gần nhất của Garmin trong `daily_metrics` của ngày `date`; `null` khi ngày không có số. */
export async function readBodyBatteryLatest(tx: UserTransaction, userId: string, date: string): Promise<number | null> {
  const [row] = await tx
    .select({ latest: dailyMetrics.bodyBatteryLatest })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.metricDate, date)));
  return row?.latest ?? null;
}
