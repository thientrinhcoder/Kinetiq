import {
  METRIC_CATALOG,
  normalizeIntradaySeries,
  type IntradaySeries,
  type MetricCode,
  type MetricScreen,
  type RawIntradayPoint,
  type SeriesInput,
} from "@kinetiq/contracts";
import type { DaySeriesKind, DaySeriesPoint, UserTransaction } from "@kinetiq/db";
import { sql } from "drizzle-orm";

/** Mục đặc tả cột chỉ thuộc màn `screen`. */
export function forScreen<T extends { code: MetricCode }>(list: ReadonlyArray<T>, screen: MetricScreen): T[] {
  return list.filter((spec) => METRIC_CATALOG[spec.code].screen === screen);
}

/** Loại `day_series` người dùng đã từng có (luật `unsupported` cho chuỗi). */
export async function readSeriesKindsSeen(tx: UserTransaction, userId: string): Promise<Set<string>> {
  const result = await tx.execute<{ kind: string }>(sql`select distinct kind from day_series where user_id = ${userId}`);
  return new Set(result.rows.map((r) => r.kind));
}

/**
 * Chuỗi đã lưu (phút từ 00:00 giờ Việt Nam của ngày) qua `normalizeIntradaySeries`; chuỗi rỗng hoặc hỏng
 * thành `no_data` ở builder. Người dùng có dữ liệu mà chưa từng có loại chuỗi này thì `unsupported`.
 */
export function seriesInput(
  points: DaySeriesPoint[] | undefined,
  date: string,
  kind: DaySeriesKind,
  kindsSeen: ReadonlySet<string>,
  hasAnyData: boolean,
): SeriesInput {
  if (hasAnyData && !kindsSeen.has(kind)) return { status: "unsupported" };
  if (!points || points.length === 0) return null;
  const raw: RawIntradayPoint[] = points.filter((p) => Array.isArray(p) && p.length === 2).map((p) => [p[0], p[1]]);
  return normalizeIntradaySeries(raw, { date, unit: "minute" });
}

/** Chuỗi `[epoch ms, giá trị]` đã chuẩn hoá theo ngày `date`. */
export function epochSeries(points: ReadonlyArray<readonly [number, number]>, date: string): IntradaySeries {
  return normalizeIntradaySeries(points, { date, unit: "epoch_ms" });
}

export const round1 = (v: number): number => Math.round(v * 10) / 10;

/** `HH:mm` giờ Việt Nam → phút từ 00:00; sai dạng là `null`. */
export function clockToMinutes(clock: string | null): number | null {
  if (clock === null) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(clock);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes < 1440 ? minutes : null;
}

const VN_OFFSET_MS = 7 * 3_600_000;

/** Phút (làm tròn) từ 00:00 giờ Việt Nam của `date` tới `instant`; âm là tối hôm trước. */
export function minutesFromDayStart(date: string, instant: Date): number {
  return Math.round((instant.getTime() - (Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS)) / 60_000);
}

/** Thời điểm `minute` phút sau 00:00 giờ Việt Nam của `date`. */
export function instantAt(date: string, minute: number): Date {
  return new Date(Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS + minute * 60_000);
}
