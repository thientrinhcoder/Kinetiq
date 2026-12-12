import {
  RecoveryScreenResponseSchema,
  SleepScreenResponseSchema,
  buildScreenMetrics,
  buildScreenSeries,
  type MetricCode,
  type MetricInput,
  type NapSession,
  type RecoveryScreenResponse,
  type SleepScreenResponse,
} from "@kinetiq/contracts";
import { dailyMetrics, sleeps, type DaySeriesPoint, type UserTransaction } from "@kinetiq/db";
import { todayInVietnam } from "../today/today-date.js";
import {
  DAILY_COLUMNS,
  DAILY_RANGES,
  SLEEP_COLUMNS,
  applyNeverSeen,
  codesOf,
  napTotalMinutes,
  nightOfClock,
  readEverSeen,
  num,
  valuesFromRow,
} from "./metric-columns.js";
import { readRecoveryDeviation } from "./recovery-baselines.js";
import { readDailyRow, readDaySeries, readSleepRow } from "./screen-reads.js";
import { clockToMinutes, forScreen, instantAt, minutesFromDayStart, readSeriesKindsSeen, seriesInput } from "./screen-helpers.js";
import { screenHeader, type ScreenContext } from "./screen-context.js";

/** Màn Giấc ngủ của ngày D: giấc ngủ chính kết thúc sáng D, điểm và chỉ số phụ của Kinetiq, số Garmin. */
export async function buildSleepScreen(tx: UserTransaction, ctx: ScreenContext): Promise<SleepScreenResponse> {
  const { userId, date, scoreDay } = ctx;
  const daily = forScreen(DAILY_COLUMNS, "sleep");
  const ranges = forScreen(DAILY_RANGES, "sleep");
  const night = await readSleepRow(tx, userId, date);
  const day = await readDailyRow(tx, userId, date);

  const sleep = scoreDay.sleep;
  const scored = sleep.value !== null;
  const bedtime = clockToMinutes(sleep.bedtime);
  const values: Partial<Record<MetricCode, MetricInput>> = {
    "sleep.score": num("sleep.score", sleep.value),
    "sleep.need": scored ? num("sleep.need", sleep.need.totalMin) : null,
    "sleep.debt": scored ? num("sleep.debt", sleep.secondary.debtMin) : null,
    "sleep.efficiency": num("sleep.efficiency", sleep.secondary.efficiencyPct),
    "sleep.consistency": num("sleep.consistency", sleep.secondary.consistency),
    "sleep.restorative_pct": num("sleep.restorative_pct", sleep.secondary.restorativePct),
    "sleep.bedtime_recommended": bedtime === null ? null : nightOfClock(bedtime),
    "sleep.start": night ? minutesFromDayStart(date, night.sleepStart) : null,
    "sleep.end": night ? minutesFromDayStart(date, night.sleepEnd) : null,
    ...valuesFromRow(night, SLEEP_COLUMNS),
    ...valuesFromRow(day, daily, ranges),
  };
  values["nap.total"] = napTotalMinutes(night, day);
  const napSeries = await readDaySeries(tx, userId, date, ["nap"]);
  const seen = new Set([
    ...(await readEverSeen(tx, sleeps, userId, SLEEP_COLUMNS)),
    ...(await readEverSeen(tx, dailyMetrics, userId, daily, ranges)),
  ]);
  // Giờ đi ngủ, thức dậy là cột bắt buộc của `sleeps`: đã có giấc ngủ nào là đã có giá trị.
  if (seen.has("sleep.asleep")) seen.add("sleep.start").add("sleep.end");
  const tracked: MetricCode[] = [...codesOf(SLEEP_COLUMNS, daily, ranges), "sleep.start", "sleep.end"];

  return SleepScreenResponseSchema.parse({
    ...screenHeader("sleep", ctx),
    metrics: buildScreenMetrics("sleep", applyNeverSeen(values, tracked, seen, ctx.hasAnyData)),
    series: buildScreenSeries("sleep", {}),
    // `nap.sessions`: từng giấc lưu ở `day_series` loại `nap`; Garmin không trả nguồn ghi nên `source` là `null`.
    naps: napSessions(napSeries.get("nap"), date),
  });
}

/** Các giấc ngủ trưa `[phút bắt đầu, phút kết thúc]` → `{ startAt, endAt, durationMin, source }`, sắp theo giờ bắt đầu; cặp hỏng bị bỏ. */
function napSessions(points: DaySeriesPoint[] | undefined, date: string): NapSession[] {
  return (points ?? [])
    .filter((p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && typeof p[1] === "number" && Number.isFinite(p[1]) && p[1] > p[0])
    .sort((a, b) => a[0] - b[0])
    .map(([start, end]) => ({
      startAt: instantAt(date, Math.round(start)).toISOString(),
      endAt: instantAt(date, Math.round(end)).toISOString(),
      durationMin: Math.round(end - start),
      source: null,
    }));
}

/** Mốc nhịp tim cao bất thường của Garmin: `[phút, bpm]` → `{ at, bpm }`; điểm hỏng bị bỏ. */
function abnormalEvents(points: DaySeriesPoint[] | undefined, date: string): Array<{ at: string; bpm: number }> {
  return (points ?? [])
    .filter((p): p is [number, number] => Array.isArray(p) && Number.isFinite(p[0]) && typeof p[1] === "number" && p[1] > 0)
    .sort((a, b) => a[0] - b[0])
    .map(([minute, bpm]) => ({ at: instantAt(date, Math.round(minute)).toISOString(), bpm: Math.round(bpm) }));
}

/**
 * Màn Hồi phục của ngày D: điểm, HRV, nhịp nghỉ, SpO2, nhịp thở; dải nền HRV, nhịp nghỉ, nhịp thở khi ngủ
 * (μ±σ, HRV trên thang log); cảnh báo lệch nền đang bật và lịch sử 90 ngày kèm lời văn đã duyệt.
 */
export async function buildRecoveryScreen(tx: UserTransaction, ctx: ScreenContext, today = todayInVietnam()): Promise<RecoveryScreenResponse> {
  const { userId, date, scoreDay } = ctx;
  const daily = forScreen(DAILY_COLUMNS, "recovery");
  const ranges = forScreen(DAILY_RANGES, "recovery");
  const day = await readDailyRow(tx, userId, date);
  const series = await readDaySeries(tx, userId, date, ["hrv", "spo2", "hr_abnormal"]);
  const kindsSeen = await readSeriesKindsSeen(tx, userId);
  const deviation = await readRecoveryDeviation(tx, userId, date, today);

  const values: Partial<Record<MetricCode, MetricInput>> = {
    "recovery.score": num("recovery.score", scoreDay.recovery.value),
    ...valuesFromRow(day, daily, ranges),
  };
  const hrv = num("hrv.night_avg", day?.hrvNightAvgMs);
  const rhr = num("hr.resting", day?.restingHrBpm);
  values["hrv.night_avg"] = hrv === null ? null : { value: hrv, baseline: deviation.bands.hrv };
  values["hr.resting"] = rhr === null ? null : { value: rhr, baseline: deviation.bands.restingHr };
  const seen = await readEverSeen(tx, dailyMetrics, userId, daily, ranges);

  const threshold = day?.abnormalHrThresholdBpm;
  return RecoveryScreenResponseSchema.parse({
    ...screenHeader("recovery", ctx),
    metrics: buildScreenMetrics("recovery", applyNeverSeen(values, codesOf(daily, ranges), seen, ctx.hasAnyData)),
    series: buildScreenSeries("recovery", {
      "hrv.night_series": seriesInput(series.get("hrv"), date, "hrv", kindsSeen, ctx.hasAnyData),
      "spo2.hourly": seriesInput(series.get("spo2"), date, "spo2", kindsSeen, ctx.hasAnyData),
    }),
    alerts: deviation.alerts,
    abnormalHr: {
      thresholdBpm: typeof threshold === "number" && threshold > 0 ? Math.round(threshold) : null,
      events: abnormalEvents(series.get("hr_abnormal"), date),
    },
    baselineBands: deviation.bands,
    alertHistory: deviation.history,
  });
}
