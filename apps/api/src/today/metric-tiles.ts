import { BASELINE_DAYS_REQUIRED, METRIC_TILE_KEYS, type MetricTile, type MetricTileKey } from "@kinetiq/contracts";
import { DATA_WINDOW_DAYS } from "../scores/score-day.js";
import { shiftDate } from "./today-date.js";

/** Số đo theo ngày của người dùng (`daily_metrics`). */
export interface DailyMetricRow {
  date: string;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  steps: number | null;
}

/** Giấc ngủ chính của đêm (`sleeps`). */
export interface SleepRow {
  date: string;
  asleepSeconds: number;
  respirationBrpm: number | null;
}

const UNITS: Record<MetricTileKey, MetricTile["unit"]> = {
  hrv_night: "ms",
  resting_hr: "bpm",
  sleep_duration: "min",
  steps: "steps",
};

/** Số chữ số thập phân khi hiển thị: HRV và nhịp tim một chữ số, thời gian ngủ (phút) và số bước là số nguyên. */
const DIGITS: Record<MetricTileKey, number> = { hrv_night: 1, resting_hr: 1, sleep_duration: 0, steps: 0 };

const round = (value: number, digits: number): number => {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
};

/**
 * Trung bình các giá trị có thật của 28 ngày trước `date` (không gồm `date`); `null` khi có dưới 14 ngày
 * có giá trị. `series` là giá trị theo ngày.
 */
export function baselineMean(date: string, series: ReadonlyMap<string, number | null>): number | null {
  const from = shiftDate(date, -DATA_WINDOW_DAYS);
  let sum = 0;
  let count = 0;
  for (const [day, value] of series) {
    if (day < from || day >= date || value === null) continue;
    sum += value;
    count += 1;
  }
  return count < BASELINE_DAYS_REQUIRED ? null : sum / count;
}

/** Bốn ô chỉ số của ngày `date` theo thứ tự `METRIC_TILE_KEYS`, kèm chênh so với trung bình 28 ngày trước. */
export function buildMetricTiles(date: string, metrics: readonly DailyMetricRow[], sleeps: readonly SleepRow[]): MetricTile[] {
  const series: Record<MetricTileKey, Map<string, number | null>> = {
    hrv_night: new Map(metrics.map((m) => [m.date, m.hrvNightMs])),
    resting_hr: new Map(metrics.map((m) => [m.date, m.restingHrBpm])),
    sleep_duration: new Map(sleeps.map((s) => [s.date, s.asleepSeconds / 60])),
    steps: new Map(metrics.map((m) => [m.date, m.steps])),
  };
  return METRIC_TILE_KEYS.map((key) => {
    const today = series[key].get(date) ?? null;
    const mean = today === null ? null : baselineMean(date, series[key]);
    const digits = DIGITS[key];
    return {
      key,
      value: today === null ? null : round(today, digits),
      unit: UNITS[key],
      deltaFromBaseline: today === null || mean === null ? null : round(today - mean, digits),
    };
  });
}
