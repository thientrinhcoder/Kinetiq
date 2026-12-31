// Đọc phục vụ việc khởi động tính lại lịch sử: khoảng ngày có dữ liệu của một người và người đó đã có
// điểm ở một phiên bản chưa. Chạy trong `withUserContext` của chính người đó (role `member`).
import { dailyMetrics, scores, sleeps, withUserContext, type Database, type DataSource, type UserTransaction } from "@kinetiq/db";
import { and, eq, sql } from "drizzle-orm";

const MEMBER = "member" as const;

export interface DataDayRange {
  from: string;
  to: string;
}

/** Ngày sớm nhất và muộn nhất có `daily_metrics` hoặc `sleeps` của nguồn; `null` khi chưa có ngày nào. */
export function readDataDayRange(db: Database, userId: string, source: DataSource): Promise<DataDayRange | null> {
  return withUserContext(db, { userId, role: MEMBER }, (tx) => readDataDayRangeIn(tx, userId, source));
}

/** Như `readDataDayRange`, trong transaction đang mở của chính người đó: thấy cả dữ liệu chưa commit. */
export async function readDataDayRangeIn(tx: UserTransaction, userId: string, source: DataSource): Promise<DataDayRange | null> {
  const [metrics] = await tx
    .select({ from: sql<string | null>`min(${dailyMetrics.metricDate})`, to: sql<string | null>`max(${dailyMetrics.metricDate})` })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.source, source)));
  const [sleep] = await tx
    .select({ from: sql<string | null>`min(${sleeps.sleepDate})`, to: sql<string | null>`max(${sleeps.sleepDate})` })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), eq(sleeps.source, source)));
  const froms = [metrics?.from, sleep?.from].filter((d): d is string => typeof d === "string");
  const tos = [metrics?.to, sleep?.to].filter((d): d is string => typeof d === "string");
  if (froms.length === 0 || tos.length === 0) return null;
  return { from: froms.sort()[0]!, to: tos.sort().at(-1)! };
}

/** Số dòng `scores` của người đó ở một phiên bản (mọi ngày, mọi kind). */
export async function countScoresAtVersion(db: Database, userId: string, algoVersion: string): Promise<number> {
  return withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const [row] = await tx
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(scores)
      .where(and(eq(scores.userId, userId), eq(scores.algoVersion, algoVersion)));
    return row?.n ?? 0;
  });
}
