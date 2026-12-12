// Cảnh báo lệch nền (Spec §9) tính trên chuỗi số đo ngày liên tiếp, dùng cho lớp luật khuyến nghị:
//   hrv_low_streak   z_hrv ≤ −1,0 trong 3 ngày liên tiếp
//   rhr_high_streak  rhr ≥ μ + max(2σ, 5) trong 3 ngày liên tiếp
//   resp_high        resp ≥ μ + 1,5 nhịp thở/phút trong 2 đêm liên tiếp
//   illness          ≥ 2 dấu hiệu cùng một ngày (đã tính bởi `illnessSignsForDay`, truyền vào dạng cờ)
// Chuỗi tính bằng nền hiện tại của người dùng cho cả các ngày trước. Không có `rhr_very_high`, `spo2_low`,
// `temp_high` và không có lời "nên đi khám" trong E4. Hàm thuần, không I/O.
import type { RecommendationFacts } from "@kinetiq/contracts";
import { zScore } from "./baseline.js";
import { ALERTS } from "./params/v1.js";
import type { RecommendDailyReading } from "./recommend/types.js";
import type { BaselineStats } from "./types.js";

export type RecommendationAlert = RecommendationFacts["alerts"][number];
export type RecommendationSkipped = RecommendationFacts["skipped"][number];

export interface AlertsInput {
  /** Ngày đang xét, `YYYY-MM-DD`; chuỗi phải kết thúc đúng ngày này. */
  date: string;
  /** Số đo các ngày gần nhất, cũ trước, mới sau. */
  recentReadings: readonly RecommendDailyReading[];
  baselines: { lnHrv: BaselineStats; restingHr: BaselineStats; respiration: BaselineStats };
  /** Ngày đang xét có từ 2 dấu hiệu sắp ốm trở lên. */
  illnessSigns: boolean;
}

export interface AlertsResult {
  /** Cảnh báo đang bật, theo thứ tự `illness`, `hrv_low_streak`, `rhr_high_streak`, `resp_high`. */
  alerts: RecommendationAlert[];
  /** Cảnh báo không đánh giá được vì thiếu nền hoặc thiếu số đo, kèm lý do. */
  skipped: RecommendationSkipped[];
}

const round1 = (v: number): number => Math.round(v * 10) / 10;
const DAY_MS = 86_400_000;
const dayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;

/** Nền đủ để so sánh: có μ, σ và không còn ở giai đoạn học. */
const usable = (s: BaselineStats): boolean => s.stage !== "learning" && s.mu !== null && s.sigma !== null;

/** `n` ngày cuối của chuỗi nếu liền nhau và kết thúc đúng `date`; không thì `null`. */
function trailingDays(readings: readonly RecommendDailyReading[], date: string, n: number): RecommendDailyReading[] | null {
  if (readings.length < n) return null;
  const window = readings.slice(-n);
  if (window[n - 1]!.date !== date) return null;
  for (let i = 1; i < n; i++) {
    if (dayNumber(window[i]!.date) - dayNumber(window[i - 1]!.date) !== 1) return null;
  }
  return window;
}

/** Giá trị của từng ngày trong cửa sổ; `null` nếu có ngày thiếu số đo hoặc số đo không dương. */
function seriesOf(window: RecommendDailyReading[], pick: (r: RecommendDailyReading) => number | null): number[] | null {
  const values: number[] = [];
  for (const r of window) {
    const v = pick(r);
    if (v === null || !Number.isFinite(v) || v <= 0) return null;
    values.push(v);
  }
  return values;
}

/** Đánh giá bốn cảnh báo §9 của E4. */
export function evaluateAlerts(input: AlertsInput): AlertsResult {
  const { date, recentReadings, baselines } = input;
  const alerts: RecommendationAlert[] = [];
  const skipped: RecommendationSkipped[] = [];

  if (input.illnessSigns) alerts.push({ code: "illness", series: [], unit: null, baseline: null });

  // hrv_low_streak
  {
    const rule = "hrv_low_streak";
    const window = trailingDays(recentReadings, date, ALERTS.hrvLowStreak.days);
    const series = window === null ? null : seriesOf(window, (r) => r.hrvMs);
    if (!usable(baselines.lnHrv)) {
      skipped.push({ rule, reason: "Nền HRV chưa đủ để so sánh" });
    } else if (series === null) {
      skipped.push({ rule, reason: `Thiếu số đo HRV của ${ALERTS.hrvLowStreak.days} ngày liên tiếp` });
    } else if (series.every((v) => zScore(Math.log(v), baselines.lnHrv)! <= ALERTS.hrvLowStreak.zMax)) {
      alerts.push({ code: rule, series, unit: "ms", baseline: round1(Math.exp(baselines.lnHrv.mu!)) });
    }
  }

  // rhr_high_streak
  {
    const rule = "rhr_high_streak";
    const window = trailingDays(recentReadings, date, ALERTS.rhrHighStreak.days);
    const series = window === null ? null : seriesOf(window, (r) => r.restingHrBpm);
    const base = baselines.restingHr;
    if (!usable(base)) {
      skipped.push({ rule, reason: "Nền nhịp tim nghỉ chưa đủ để so sánh" });
    } else if (series === null) {
      skipped.push({ rule, reason: `Thiếu số đo nhịp tim nghỉ của ${ALERTS.rhrHighStreak.days} ngày liên tiếp` });
    } else {
      const delta = Math.max(ALERTS.rhrHighStreak.sigmaMultiplier * base.sigma!, ALERTS.rhrHighStreak.minDeltaBpm);
      if (series.every((v) => v >= base.mu! + delta)) alerts.push({ code: rule, series, unit: "bpm", baseline: round1(base.mu!) });
    }
  }

  // resp_high
  {
    const rule = "resp_high";
    const window = trailingDays(recentReadings, date, ALERTS.respHigh.nights);
    const series = window === null ? null : seriesOf(window, (r) => r.respirationBrpm);
    const base = baselines.respiration;
    if (!usable(base)) {
      skipped.push({ rule, reason: "Nền nhịp thở chưa đủ để so sánh" });
    } else if (series === null) {
      skipped.push({ rule, reason: `Thiếu số đo nhịp thở của ${ALERTS.respHigh.nights} đêm liên tiếp` });
    } else if (series.every((v) => v >= base.mu! + ALERTS.respHigh.deltaBrpm)) {
      alerts.push({ code: rule, series, unit: "brpm", baseline: round1(base.mu!) });
    }
  }

  return { alerts, skipped };
}
