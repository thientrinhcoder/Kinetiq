// Số đo đã lọc hợp lệ cho dải nền và cảnh báo lệch nền (Spec §2.2, §9), dùng chung giữa lịch sử cảnh báo của màn Hồi
// phục (API) và phần tính lại cảnh báo của tổng kết tuần (worker), để hai nơi luôn cùng luật và cùng tập cảnh báo,
// kể cả `spo2_low` (SpO2 khi ngủ) và `rhr_very_high`.
import { dailyMetrics, readSickDates, sleeps, type UserTransaction } from "@kinetiq/db";
import { BASELINE, validateDay, type BaselineDeviationDayInput } from "@kinetiq/scoring";
import { and, between, eq } from "drizzle-orm";
import { shiftDate } from "./day-dates.js";

/** Số đo một ngày đã đọc từ `daily_metrics` (`hrv`, `rhr`, `spo2`). */
export interface DeviationMetricRow {
  date: string;
  hrv: number | null;
  rhr: number | null;
  /** SpO2 trung bình khi ngủ (%); vắng khi nơi gọi không đọc cột này. */
  spo2?: number | null;
}

/** Số đo một đêm đã đọc từ `sleeps` (`asleepSeconds`, `resp`). */
export interface DeviationSleepRow {
  date: string;
  asleepSeconds: number;
  resp: number | null;
}

/**
 * Số đo đã lọc hợp lệ (`validateDay`) của mọi ngày có `daily_metrics` hoặc `sleeps`, tăng dần theo ngày. Ngày trong
 * `sickDates` vẫn giữ số đo để hiển thị nhưng không vào nền. SpO2 không vào nền, chỉ dùng cho cảnh báo `spo2_low`.
 */
export function deviationInputsFrom(
  metrics: readonly DeviationMetricRow[],
  nights: readonly DeviationSleepRow[],
  sickDates: ReadonlySet<string> = new Set(),
): BaselineDeviationDayInput[] {
  const metricByDate = new Map(metrics.map((m) => [m.date, m]));
  const sleepByDate = new Map(nights.map((s) => [s.date, s]));
  const dates = [...new Set([...metricByDate.keys(), ...sleepByDate.keys()])].sort();
  return dates.map((date) => {
    const m = metricByDate.get(date);
    const s = sleepByDate.get(date);
    const v = validateDay({
      mainSleep: s ? { asleepMin: s.asleepSeconds / 60 } : null,
      hrvNightMs: m?.hrv ?? null,
      restingHrBpm: m?.rhr ?? null,
      respirationBrpm: s?.resp ?? null,
      sick: sickDates.has(date),
    });
    return {
      date,
      hrvNightMs: v.hrvNightMs,
      restingHrBpm: v.restingHrBpm,
      respirationBrpm: v.respirationBrpm,
      spo2SleepAvgPct: m?.spo2 ?? null,
      baseline: v.baseline,
    };
  });
}

/** Số đo đã lọc hợp lệ của mọi ngày trong `[from − 28, to]` có `daily_metrics` hoặc `sleeps`; ngày ốm theo nhật ký không vào nền. */
export async function readDeviationInputs(tx: UserTransaction, userId: string, from: string, to: string): Promise<BaselineDeviationDayInput[]> {
  const start = shiftDate(from, -BASELINE.windowDays);
  const metrics = await tx
    .select({
      date: dailyMetrics.metricDate,
      hrv: dailyMetrics.hrvNightAvgMs,
      rhr: dailyMetrics.restingHrBpm,
      spo2: dailyMetrics.spo2SleepAvgPct,
    })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), between(dailyMetrics.metricDate, start, to)));
  const nights = await tx
    .select({ date: sleeps.sleepDate, asleepSeconds: sleeps.asleepSeconds, resp: sleeps.avgRespirationBrpm })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), between(sleeps.sleepDate, start, to)));
  const sickDates = await readSickDates(tx, userId, start, to);
  return deviationInputsFrom(metrics, nights, sickDates);
}
