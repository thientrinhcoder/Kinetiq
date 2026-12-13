import {
  activities,
  bodyMeasurements,
  cycleDays,
  dailyMetrics,
  daySeries,
  fitnessMetrics,
  hrSamples,
  sleeps,
  sourceHrProfiles,
  type DaySeriesKind,
  type DaySeriesPoint,
  type UserTransaction,
} from "@kinetiq/db";
import { vietnamDayBounds } from "@kinetiq/sources";
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, lte } from "drizzle-orm";

/*
 * Truy vấn một ngày cho các màn Chỉ số. Mọi truy vấn chạy trên `tx` của `UserContextService.run` (RLS) và
 * lọc theo `userId`, nên Admin cũng chỉ nhận dữ liệu của chính mình.
 */

export async function readDailyRow(tx: UserTransaction, userId: string, date: string) {
  const [row] = await tx
    .select()
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.metricDate, date)))
    .limit(1);
  return row ?? null;
}

/** Giấc ngủ chính của ngày D (dòng `sleeps` có `sleep_date = D`). */
export async function readSleepRow(tx: UserTransaction, userId: string, date: string) {
  const [row] = await tx
    .select()
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), eq(sleeps.sleepDate, date)))
    .limit(1);
  return row ?? null;
}

/** Lần đo VO2 max và tuổi thể lực gần nhất không sau `date` (hai trường có thể ở hai dòng khác nhau). */
export async function readLatestFitness(tx: UserTransaction, userId: string, date: string) {
  const latest = (column: typeof fitnessMetrics.vo2max | typeof fitnessMetrics.fitnessAge) =>
    tx
      .select()
      .from(fitnessMetrics)
      .where(and(eq(fitnessMetrics.userId, userId), lte(fitnessMetrics.metricDate, date), isNotNull(column)))
      .orderBy(desc(fitnessMetrics.metricDate))
      .limit(1);
  const [vo2] = await latest(fitnessMetrics.vo2max);
  const [age] = await latest(fitnessMetrics.fitnessAge);
  return { vo2: vo2 ?? null, age: age ?? null };
}

/** Lần cân gần nhất không sau `date`. */
export async function readLatestBody(tx: UserTransaction, userId: string, date: string) {
  const [row] = await tx
    .select()
    .from(bodyMeasurements)
    .where(and(eq(bodyMeasurements.userId, userId), lte(bodyMeasurements.measureDate, date)))
    .orderBy(desc(bodyMeasurements.measureDate))
    .limit(1);
  return row ?? null;
}

export async function readHrProfile(tx: UserTransaction, userId: string) {
  const [row] = await tx.select().from(sourceHrProfiles).where(eq(sourceHrProfiles.userId, userId)).limit(1);
  return row ?? null;
}

export async function readCycleRow(tx: UserTransaction, userId: string, date: string) {
  const [row] = await tx
    .select()
    .from(cycleDays)
    .where(and(eq(cycleDays.userId, userId), eq(cycleDays.cycleDate, date)))
    .limit(1);
  return row ?? null;
}

/** Chuỗi trong ngày đã lưu của `date` theo loại. */
export async function readDaySeries(
  tx: UserTransaction,
  userId: string,
  date: string,
  kinds: readonly DaySeriesKind[],
): Promise<Map<string, DaySeriesPoint[]>> {
  const rows = await tx
    .select({ kind: daySeries.kind, points: daySeries.points })
    .from(daySeries)
    .where(and(eq(daySeries.userId, userId), eq(daySeries.metricDate, date), inArray(daySeries.kind, [...kinds])));
  return new Map(rows.map((r) => [r.kind, Array.isArray(r.points) ? r.points : []]));
}

/** Mẫu nhịp tim của ngày lịch giờ Việt Nam `date`, cũ trước: `[epoch ms, bpm]`. */
export async function readHrSeries(tx: UserTransaction, userId: string, date: string): Promise<Array<[number, number]>> {
  const { start, end } = vietnamDayBounds({ from: date, to: date });
  const rows = await tx
    .select({ ts: hrSamples.ts, bpm: hrSamples.bpm })
    .from(hrSamples)
    .where(and(eq(hrSamples.userId, userId), gte(hrSamples.ts, start), lt(hrSamples.ts, end)))
    .orderBy(asc(hrSamples.ts));
  return rows.map((r) => [r.ts.getTime(), r.bpm]);
}

/** Giây theo năm vùng nhịp tim của các buổi tập `activityIds`. */
export function readActivityZones(tx: UserTransaction, userId: string, activityIds: readonly string[]) {
  if (activityIds.length === 0) return Promise.resolve([]);
  return tx
    .select({
      z1: activities.hrZone1Seconds,
      z2: activities.hrZone2Seconds,
      z3: activities.hrZone3Seconds,
      z4: activities.hrZone4Seconds,
      z5: activities.hrZone5Seconds,
    })
    .from(activities)
    .where(and(eq(activities.userId, userId), inArray(activities.sourceActivityId, [...activityIds])));
}
