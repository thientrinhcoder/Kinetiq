import type { BaselineAlertEvent, MetricBaseline, RecoveryBaselineBands } from "@kinetiq/contracts";
import { dailyMetrics, readSickDates, sleeps, type UserTransaction } from "@kinetiq/db";
import {
  ALERTS,
  BASELINE,
  BASELINE_DEVIATION,
  baselineDeviation,
  computeBaseline,
  illnessSignsForDay,
  validateDay,
  type BaselineBand,
  type BaselineDeviationDay,
  type BaselineDeviationDayInput,
  type RecommendationAlert,
} from "@kinetiq/scoring";
import { and, between, eq } from "drizzle-orm";
import { shiftDate } from "../today/today-date.js";

/*
 * Dải nền cá nhân và lịch sử cảnh báo lệch nền (Spec §2.2, §9) cho màn Hồi phục và xu hướng, dựng bằng
 * `baselineDeviation` của `@kinetiq/scoring` trên đúng số đo đã lọc hợp lệ như lần tính điểm (`validateDay`).
 * Cảnh báo chuỗi cần đủ 3 ngày (2 đêm với nhịp thở), nên một đêm lệch không bật cảnh báo chuỗi; `illness`
 * giữ theo §9 (≥ 2 dấu hiệu cùng ngày). Ngày có mục nhật ký "Ốm / mệt" không vào nền, như lần tính điểm (Spec §2).
 */

/** Câu chung dưới thẻ cảnh báo (mẫu PO). */
export const BASELINE_ALERT_NOTE = "Đây là so sánh với mức nền của bạn, không phải chẩn đoán.";

/** Số đo một ngày đã đọc từ `daily_metrics` (`hrv`, `rhr`) và `sleeps` (`asleepSeconds`, `resp`). */
export interface DeviationMetricRow {
  date: string;
  hrv: number | null;
  rhr: number | null;
}
export interface DeviationSleepRow {
  date: string;
  asleepSeconds: number;
  resp: number | null;
}

/**
 * Số đo đã lọc hợp lệ (`validateDay`) của mọi ngày có `daily_metrics` hoặc `sleeps`, tăng dần theo ngày. Ngày trong
 * `sickDates` vẫn giữ số đo để hiển thị nhưng không vào nền.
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
    return { date, hrvNightMs: v.hrvNightMs, restingHrBpm: v.restingHrBpm, respirationBrpm: v.respirationBrpm, baseline: v.baseline };
  });
}

/** Số đo đã lọc hợp lệ của mọi ngày trong `[from − 28, to]` có `daily_metrics` hoặc `sleeps`; ngày ốm theo nhật ký không vào nền. */
export async function readDeviationInputs(tx: UserTransaction, userId: string, from: string, to: string): Promise<BaselineDeviationDayInput[]> {
  const start = shiftDate(from, -BASELINE.windowDays);
  const metrics = await tx
    .select({ date: dailyMetrics.metricDate, hrv: dailyMetrics.hrvNightAvgMs, rhr: dailyMetrics.restingHrBpm })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), between(dailyMetrics.metricDate, start, to)));
  const nights = await tx
    .select({ date: sleeps.sleepDate, asleepSeconds: sleeps.asleepSeconds, resp: sleeps.avgRespirationBrpm })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), between(sleeps.sleepDate, start, to)));
  const sickDates = await readSickDates(tx, userId, start, to);
  return deviationInputsFrom(metrics, nights, sickDates);
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

/** Dải nền của `@kinetiq/scoring` sang `MetricBaseline` (làm tròn hai chữ số; làm tròn giữ thứ tự low ≤ mean ≤ high). */
export function toMetricBaseline(band: BaselineBand | null): MetricBaseline | null {
  if (band === null) return null;
  return { mean: round2(band.mean), sd: round2(band.sd), low: round2(band.low), high: round2(band.high) };
}

export function bandsOf(day: BaselineDeviationDay | undefined): RecoveryBaselineBands {
  return {
    hrv: toMetricBaseline(day?.bands.hrv ?? null),
    restingHr: toMetricBaseline(day?.bands.restingHr ?? null),
    respiration: toMetricBaseline(day?.bands.respiration ?? null),
  };
}

/** Số dấu hiệu lệch nền của ngày `date` (Spec §9), cùng nền và cùng hàm với `baselineDeviation`. */
export function illnessSignCount(days: readonly BaselineDeviationDayInput[], date: string): number {
  const values = (pick: (d: BaselineDeviationDayInput) => number | null) =>
    days.flatMap((d) => {
      const v = pick(d);
      return v === null ? [] : [{ date: d.date, value: v }];
    });
  const baselines = {
    lnHrv: computeBaseline(values((d) => d.baseline.lnHrv), date, BASELINE.sigmaFloor.lnHrv),
    restingHr: computeBaseline(values((d) => d.baseline.restingHr), date, BASELINE.sigmaFloor.restingHr),
    respiration: computeBaseline(values((d) => d.baseline.respiration), date, BASELINE.sigmaFloor.respiration),
  };
  const today = days.find((d) => d.date === date);
  if (!today) return 0;
  return illnessSignsForDay(today, baselines).length;
}

/** `2026-12-09` → `09/12` (và `09/12/2026` khi `withYear`). */
function shortDate(date: string, withYear = false): string {
  const [y, m, d] = date.split("-");
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
}

const TITLES: Record<RecommendationAlert["code"], string> = {
  hrv_low_streak: "HRV thấp hơn mức nền",
  rhr_high_streak: "Nhịp tim nghỉ cao hơn mức nền",
  resp_high: "Nhịp thở khi ngủ cao hơn mức nền",
  illness: "Nhiều chỉ số cùng lệch nền",
  rhr_very_high: "Nhịp tim nghỉ cao hơn nhiều so với mức nền",
  spo2_low: "SpO2 khi ngủ thấp",
};

/**
 * Câu mô tả theo mẫu PO đã duyệt. `date` là ngày bật cảnh báo, `today` là hôm nay giờ Việt Nam (câu
 * `illness` nói "Hôm nay" chỉ khi ngày bật là hôm nay).
 */
export function alertMessage(alert: RecommendationAlert, date: string, today: string): string {
  switch (alert.code) {
    case "hrv_low_streak": {
      const first = shiftDate(date, -(ALERTS.hrvLowStreak.days - 1));
      return `HRV của bạn thấp hơn mức nền ${ALERTS.hrvLowStreak.days} ngày liên tiếp (${shortDate(first)}–${shortDate(date, true)}).`;
    }
    case "rhr_high_streak": {
      const excess = alert.baseline === null || alert.series.length === 0 ? null : Math.round(Math.min(...alert.series) - alert.baseline);
      const amount = excess === null ? "" : ` +${excess} bpm`;
      return `Nhịp tim nghỉ cao hơn mức nền${amount} trong ${ALERTS.rhrHighStreak.days} ngày liên tiếp.`;
    }
    case "resp_high":
      return `Nhịp thở khi ngủ cao hơn mức nền ${ALERTS.respHigh.nights} đêm liên tiếp.`;
    // Mức "khuyên đi khám" (Spec §9): chỉ nói nên kiểm tra với bác sĩ, không nêu bệnh.
    case "rhr_very_high":
      return `Nhịp tim nghỉ cao hơn mức nền từ ${ALERTS.rhrVeryHigh.deltaBpm} bpm trở lên trong ${alert.series.length || ALERTS.rhrVeryHigh.days} ngày liên tiếp. Nên kiểm tra với bác sĩ.`;
    case "spo2_low":
      return `SpO2 khi ngủ dưới ${ALERTS.spo2Low.belowPct}% trong ${alert.series.length || ALERTS.spo2Low.nights} đêm liên tiếp. Nên kiểm tra với bác sĩ.`;
    case "illness": {
      const n = alert.signCount ?? ALERTS.illnessSigns.minSigns;
      return date === today
        ? `Hôm nay có ${n} chỉ số cùng lệch khỏi mức nền. Nên ưu tiên nghỉ ngơi.`
        : `Ngày ${shortDate(date)} có ${n} chỉ số cùng lệch khỏi mức nền.`;
    }
  }
}

/** Gắn `signCount` cho `illness` (2–4); mã khác giữ nguyên. */
export function withSignCount(alerts: readonly RecommendationAlert[], days: readonly BaselineDeviationDayInput[], date: string): RecommendationAlert[] {
  return alerts.map((a) => {
    if (a.code !== "illness") return a;
    const n = illnessSignCount(days, date);
    return n >= ALERTS.illnessSigns.minSigns && n <= 4 ? { ...a, signCount: n } : a;
  });
}

export interface RecoveryDeviation {
  /** Cảnh báo đang bật ngày `to`. */
  alerts: RecommendationAlert[];
  bands: RecoveryBaselineBands;
  history: { from: string; to: string; note: string; events: BaselineAlertEvent[] };
}

/**
 * Dải nền ngày `to`, cảnh báo đang bật và lịch sử cảnh báo của tối đa 90 ngày kết thúc ở `to` (mới trước).
 * `today` là hôm nay giờ Việt Nam, chỉ dùng cho lời văn.
 */
export async function readRecoveryDeviation(tx: UserTransaction, userId: string, to: string, today: string): Promise<RecoveryDeviation> {
  const from = shiftDate(to, -(BASELINE_DEVIATION.maxRangeDays - 1));
  const inputs = await readDeviationInputs(tx, userId, from, to);
  const days = baselineDeviation({ from, to, days: inputs });
  const events: BaselineAlertEvent[] = [];
  for (const day of [...days].reverse()) {
    for (const alert of withSignCount(day.alerts, inputs, day.date)) {
      events.push({ ...alert, date: day.date, title: TITLES[alert.code], message: alertMessage(alert, day.date, today) });
    }
  }
  const last = days[days.length - 1];
  return {
    alerts: last ? withSignCount(last.alerts, inputs, to) : [],
    bands: bandsOf(last),
    history: { from, to, note: BASELINE_ALERT_NOTE, events },
  };
}

/** Dải nền ngày `date` cho xu hướng của HRV, nhịp nghỉ, nhịp thở khi ngủ. */
export async function readBandsAt(tx: UserTransaction, userId: string, date: string): Promise<RecoveryBaselineBands> {
  const inputs = await readDeviationInputs(tx, userId, date, date);
  return bandsOf(baselineDeviation({ from: date, to: date, days: inputs })[0]);
}
