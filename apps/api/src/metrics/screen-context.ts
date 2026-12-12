import { DEFAULT_TIMEZONE, type ScoreCalibration, type ScoreDay } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { sql } from "drizzle-orm";
import { DATA_WINDOW_DAYS, scoreDayFromStoredRows } from "../scores/score-day.js";
import { shiftDate } from "../today/today-date.js";
import { readScoreRows, readUpdatedAt } from "../today/today-reads.js";

/** Phần chung của mọi phản hồi màn và các dữ kiện mà nhiều màn cần. */
export interface ScreenContext {
  userId: string;
  date: string;
  /** Điểm của ngày đã ghép từ `scores` (phiên bản hiện hành nếu có). */
  scoreDay: ScoreDay;
  calibration: ScoreCalibration;
  updatedAt: string | null;
  /** Ngày đầu tiên có `daily_metrics` hoặc `sleeps`; `null` khi người dùng chưa có dữ liệu nào. */
  firstDataDate: string | null;
  hasAnyData: boolean;
}

/** Số ngày có dữ liệu trong 28 ngày trước `date` và ngày dữ liệu đầu tiên, một truy vấn. */
export async function readDataDays(tx: UserTransaction, userId: string, date: string): Promise<{ days: number; first: string | null }> {
  const from = shiftDate(date, -DATA_WINDOW_DAYS);
  const result = await tx.execute<{ days: number; first: string | null }>(sql`
    select
      (select count(*)::int from (
        select metric_date as d from daily_metrics where user_id = ${userId} and metric_date >= ${from} and metric_date < ${date}
        union
        select sleep_date from sleeps where user_id = ${userId} and sleep_date >= ${from} and sleep_date < ${date}
      ) x) as days,
      (select to_char(least(
        (select min(metric_date) from daily_metrics where user_id = ${userId}),
        (select min(sleep_date) from sleeps where user_id = ${userId})
      ), 'YYYY-MM-DD')) as first`);
  const row = result.rows[0];
  return { days: row?.days ?? 0, first: row?.first ?? null };
}

export async function readScreenContext(tx: UserTransaction, userId: string, date: string): Promise<ScreenContext> {
  const scoreRows = await readScoreRows(tx, userId, date);
  const { days, first } = await readDataDays(tx, userId, date);
  const scoreDay = scoreDayFromStoredRows(date, scoreRows, days);
  const updated = await readUpdatedAt(tx, userId);
  return {
    userId,
    date,
    scoreDay,
    calibration: scoreDay.calibration,
    updatedAt: updated === null ? null : updated.toISOString(),
    firstDataDate: first,
    hasAnyData: first !== null,
  };
}

/** Đầu phản hồi màn (trừ `metrics`, `series` và trường riêng). */
export function screenHeader<S extends string>(screen: S, ctx: ScreenContext) {
  return { screen, date: ctx.date, timezone: DEFAULT_TIMEZONE, calibration: ctx.calibration, updatedAt: ctx.updatedAt };
}

/** Số ngày lịch sử cần để hiện tải 28 ngày và tỷ lệ 7/28 (Spec §7). */
export const CHRONIC_LOAD_DAYS = 28;

/** Ngày `date` đã có đủ 28 ngày dữ liệu (tính từ ngày dữ liệu đầu tiên tới `date`, gồm cả hai đầu). */
export function hasChronicHistory(firstDataDate: string | null, date: string): boolean {
  return firstDataDate !== null && shiftDate(firstDataDate, CHRONIC_LOAD_DAYS - 1) <= date;
}
