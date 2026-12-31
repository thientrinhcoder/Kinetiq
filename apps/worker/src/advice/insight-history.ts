// Lịch sử cho nhận định AI, chỉ đọc khi người dùng cho phép: trung bình 7, 28, 90 ngày, chênh lệch và xu hướng của từng chỉ
// số, kèm trung bình tháng. Mọi số tính sẵn ở đây; dòng số đo thô không rời khỏi hàm này.
import type { AdviceFigure } from "@kinetiq/contracts";
import type { InsightHistory } from "@kinetiq/agent";
import type { UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION, fmt1, fmtDuration, fmtInt } from "@kinetiq/scoring";
import { sql } from "drizzle-orm";
import { shiftDate } from "./day-dates.js";

const LONG_DAYS = 90;
const MONTHS = 6;
/** Số ngày có số tối thiểu để một trung bình có nghĩa. */
const MIN_DAYS: Record<number, number> = { 7: 4, 28: 14, 90: 45 };
const MIN_MONTH_DAYS = 10;
/** Chênh lệch 7 với 28 ngày dưới mức này là đi ngang. */
const TREND_DIFF = 0.03;

interface Metric {
  key: string;
  label: string;
  unit: string | null;
  format: (v: number) => string;
  round: (v: number) => number;
  monthly?: boolean;
}

const int = (v: number): number => Math.round(v);
const dec1 = (v: number): number => Math.round(v * 10) / 10;
const dec2 = (v: number): number => Math.round(v * 100) / 100;
const METRICS: readonly Metric[] = [
  { key: "recovery", label: "Hồi phục", unit: "pct", format: (v) => `${fmtInt(v)}%`, round: int },
  { key: "hrv", label: "HRV", unit: "ms", format: (v) => `${fmt1(v)} ms`, round: dec1, monthly: true },
  { key: "rhr", label: "Nhịp tim nghỉ", unit: "bpm", format: (v) => `${fmt1(v)} bpm`, round: dec1, monthly: true },
  { key: "sleep", label: "Thời gian ngủ", unit: "min", format: (v) => fmtDuration(int(v)), round: int, monthly: true },
  { key: "strain", label: "Strain", unit: "strain", format: fmt1, round: dec1 },
  { key: "stress", label: "Căng thẳng", unit: null, format: fmtInt, round: int },
  { key: "acwr", label: "Tải 7/28 ngày", unit: null, format: (v) => dec2(v).toFixed(2).replace(".", ","), round: dec2 },
];

type HistoryRow = { date: string; key: string; value: number };

async function readHistoryRows(tx: UserTransaction, userId: string, from: string, to: string): Promise<HistoryRow[]> {
  const result = await tx.execute<HistoryRow>(sql`
    with picked as (
      select distinct on (score_date, kind) score_date, kind, value, components
      from scores
      where user_id = ${userId} and score_date between ${from}::date and ${to}::date and kind in ('recovery', 'strain')
      order by score_date, kind, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc
    ), stress as (
      select distinct on (metric_date) metric_date, summary
      from derived_days
      where user_id = ${userId} and metric_date between ${from}::date and ${to}::date and kind = 'stress'
      order by metric_date, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc
    ), rows as (
      select score_date as day, kind as key, value::float8 as value from picked
      union all
      select score_date, 'acwr', (components #>> '{load,acwr}')::float8 from picked where kind = 'strain'
      union all
      select metric_date, 'stress', (summary ->> 'avg')::float8 from stress
      union all
      select metric_date, 'hrv', max(hrv_night_avg_ms)::float8 from daily_metrics
      where user_id = ${userId} and metric_date between ${from}::date and ${to}::date group by metric_date
      union all
      select metric_date, 'rhr', min(resting_hr_bpm)::float8 from daily_metrics
      where user_id = ${userId} and metric_date between ${from}::date and ${to}::date group by metric_date
      union all
      select sleep_date, 'sleep', max(asleep_seconds)::float8 / 60 from sleeps
      where user_id = ${userId} and sleep_date between ${from}::date and ${to}::date group by sleep_date
    )
    select to_char(day, 'YYYY-MM-DD') as date, key, value from rows where value is not null`);
  return result.rows;
}

const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;

/** Tính tóm tắt từ các dòng đã đọc; `end` là ngày cuối (hôm qua của ngày lời khuyên). */
export function summarizeHistory(rows: readonly HistoryRow[], end: string): InsightHistory | null {
  const figures: AdviceFigure[] = [];
  const trends: string[] = [];
  const used = new Set<string>();
  const currentMonth = shiftDate(end, 1).slice(0, 7);
  for (const m of METRICS) {
    const series = rows.filter((r) => r.key === m.key);
    const averages = new Map<number, number>();
    for (const days of [7, 28, LONG_DAYS]) {
      const from = shiftDate(end, 1 - days);
      const inRange = series.filter((r) => r.date >= from && r.date <= end);
      if (inRange.length < MIN_DAYS[days]!) continue;
      const avg = mean(inRange.map((r) => r.value));
      averages.set(days, avg);
      figures.push({ label: `${m.label} trung bình ${days} ngày`, value: m.round(avg), unit: m.unit, display: m.format(m.round(avg)) });
      for (const r of inRange) used.add(r.date);
    }
    const short = averages.get(7);
    const base = averages.get(28);
    if (short !== undefined && base !== undefined && base !== 0) {
      const diff = (short - base) / base;
      const direction = diff > TREND_DIFF ? "cao hơn" : diff < -TREND_DIFF ? "thấp hơn" : "gần bằng";
      const gap = Math.abs(m.round(m.round(short) - m.round(base)));
      const amount = direction === "gần bằng" || gap === 0 ? "" : ` ${m.format(gap)}`;
      trends.push(`${m.label} 7 ngày qua ${direction} trung bình 28 ngày${amount}`);
    }
    if (!m.monthly) continue;
    const months = new Map<string, HistoryRow[]>();
    for (const r of series) if (r.date.slice(0, 7) < currentMonth) months.set(r.date.slice(0, 7), [...(months.get(r.date.slice(0, 7)) ?? []), r]);
    for (const [month, list] of [...months].sort(([a], [b]) => a.localeCompare(b)).slice(-MONTHS)) {
      if (list.length < MIN_MONTH_DAYS) continue;
      const avg = m.round(mean(list.map((r) => r.value)));
      figures.push({ label: `${m.label} trung bình tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`, value: avg, unit: m.unit, display: m.format(avg) });
      for (const r of list) used.add(r.date);
    }
  }
  return figures.length === 0 ? null : { days: used.size, figures, trends };
}

/** Tóm tắt lịch sử tới hôm qua của `date`; `null` khi chưa đủ ngày để tính trung bình nào. */
export async function readInsightHistory(tx: UserTransaction, userId: string, date: string): Promise<InsightHistory | null> {
  const end = shiftDate(date, -1);
  const [year, month] = [Number(date.slice(0, 4)), Number(date.slice(5, 7))];
  const firstMonth = new Date(Date.UTC(year, month - 1 - MONTHS, 1)).toISOString().slice(0, 10);
  const longFrom = shiftDate(date, -LONG_DAYS);
  return summarizeHistory(await readHistoryRows(tx, userId, firstMonth < longFrom ? firstMonth : longFrom, end), end);
}
