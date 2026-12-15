// Dải nền cá nhân μ±σ theo ngày và lịch sử cảnh báo lệch nền cho một khoảng ngày (Spec §2.2, §9).
// Hàm thuần, không I/O. Dùng lại `computeBaseline`, `illnessSignsForDay`, `evaluateAlerts`; không đổi
// luật: mọi mã của `evaluateAlerts` đều có thể bật, kể cả mức khuyên đi khám `rhr_very_high` và `spo2_low`
// (`spo2_low` chỉ đánh giá được khi đầu vào có SpO2 khi ngủ). Không có `temp_high`.
//
// - Nền của ngày D lấy 28 ngày trước D như mọi điểm khác; `null` khi chỉ số còn ở giai đoạn học (n < 7).
// - HRV có nền trên ln(ms): dải hiển thị theo ms là [e^(μ−σ), e^(μ+σ)], tâm e^μ, không đối xứng;
//   `sd` là nửa độ rộng dải để map sang `MetricBaseline { mean, sd }`.
// - Cảnh báo của ngày D dùng chuỗi các ngày D − 2 … D (ngày thiếu là số đo `null`), nên một đêm lệch nền
//   không đủ cho cảnh báo chuỗi.
import { computeBaseline } from "./baseline.js";
import { evaluateAlerts, type RecommendationAlert, type RecommendationSkipped } from "./alerts.js";
import { ALERTS, BASELINE, BASELINE_DEVIATION } from "./params/v1.js";
import type { RecommendDailyReading } from "./recommend/types.js";
import { illnessSignsForDay, type RecoveryBaselines } from "./recovery.js";
import type { BaselineStats, BaselineValue, LocalDate } from "./types.js";
import type { DayValidationResult } from "./validate.js";

const DAY_MS = 86_400_000;

/** Số đo đã lọc hợp lệ và giá trị vào nền của một ngày, đúng các trường của `validateDay`. */
export interface BaselineDeviationDayInput
  extends Pick<DayValidationResult, "hrvNightMs" | "restingHrBpm" | "respirationBrpm" | "baseline"> {
  date: LocalDate;
  /** SpO2 trung bình khi ngủ (%), cho cảnh báo `spo2_low`; vắng hoặc `null` khi đêm đó không đo. Không vào nền. */
  spo2SleepAvgPct?: number | null;
}

export interface BaselineDeviationInput {
  /** Ngày đầu và cuối của khoảng, tính cả hai đầu, tối đa 90 ngày. */
  from: LocalDate;
  to: LocalDate;
  /** Mọi ngày từ `from − 28` tới `to` mà có số đo; trùng ngày thì giữ bản sau. */
  days: readonly BaselineDeviationDayInput[];
}

/** Dải nền một chỉ số, cùng đơn vị với số đo hiển thị (HRV theo ms). */
export interface BaselineBand {
  mean: number;
  sd: number;
  low: number;
  high: number;
  n: number;
  stage: "provisional" | "full";
}

export interface BaselineDeviationDay {
  date: LocalDate;
  bands: { hrv: BaselineBand | null; restingHr: BaselineBand | null; respiration: BaselineBand | null };
  /** Cảnh báo đang bật hôm đó, thứ tự như `evaluateAlerts`. */
  alerts: RecommendationAlert[];
  /** Cảnh báo không đánh giá được, kèm lý do. */
  skipped: RecommendationSkipped[];
}

function dayNumber(date: LocalDate, label: string): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`${label} "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return ms / DAY_MS;
}

const dateOf = (day: number): LocalDate => new Date(day * DAY_MS).toISOString().slice(0, 10);

function band(stats: BaselineStats, toDisplay?: (v: number) => number): BaselineBand | null {
  if (stats.stage === "learning" || stats.mu === null || stats.sigma === null) return null;
  const f = toDisplay ?? ((v: number) => v);
  const low = f(stats.mu - stats.sigma);
  const high = f(stats.mu + stats.sigma);
  return { mean: f(stats.mu), sd: (high - low) / 2, low, high, n: stats.n, stage: stats.stage };
}

/**
 * Dải nền và cảnh báo lệch nền của từng ngày trong `[from, to]`, cũ trước. Ném `RangeError` khi ngày sai
 * dạng, `from` sau `to` hoặc khoảng dài quá 90 ngày.
 */
export function baselineDeviation(input: BaselineDeviationInput): BaselineDeviationDay[] {
  const from = dayNumber(input.from, "Ngày đầu");
  const to = dayNumber(input.to, "Ngày cuối");
  if (from > to) throw new RangeError(`Ngày đầu ${input.from} không được sau ngày cuối ${input.to}.`);
  if (to - from + 1 > BASELINE_DEVIATION.maxRangeDays) {
    throw new RangeError(`Khoảng ngày tối đa ${BASELINE_DEVIATION.maxRangeDays} ngày, nhận ${to - from + 1}.`);
  }

  const byDay = new Map<number, BaselineDeviationDayInput>();
  for (const d of input.days) byDay.set(dayNumber(d.date, "Ngày của số đo"), d);

  const values = (pick: (d: BaselineDeviationDayInput) => number | null): BaselineValue[] => {
    const out: BaselineValue[] = [];
    for (const d of byDay.values()) {
      const v = pick(d);
      if (v !== null) out.push({ date: d.date, value: v });
    }
    return out;
  };
  const lnHrv = values((d) => d.baseline.lnHrv);
  const restingHr = values((d) => d.baseline.restingHr);
  const respiration = values((d) => d.baseline.respiration);
  const streak = Math.max(ALERTS.hrvLowStreak.days, ALERTS.rhrHighStreak.days, ALERTS.respHigh.nights);

  const result: BaselineDeviationDay[] = [];
  for (let day = from; day <= to; day += 1) {
    const date = dateOf(day);
    const baselines: RecoveryBaselines = {
      lnHrv: computeBaseline(lnHrv, date, BASELINE.sigmaFloor.lnHrv),
      restingHr: computeBaseline(restingHr, date, BASELINE.sigmaFloor.restingHr),
      respiration: computeBaseline(respiration, date, BASELINE.sigmaFloor.respiration),
    };
    const recentReadings: RecommendDailyReading[] = [];
    for (let k = day - streak + 1; k <= day; k += 1) {
      const d = byDay.get(k);
      recentReadings.push({
        date: dateOf(k),
        hrvMs: d?.hrvNightMs ?? null,
        restingHrBpm: d?.restingHrBpm ?? null,
        respirationBrpm: d?.respirationBrpm ?? null,
        spo2SleepAvgPct: d?.spo2SleepAvgPct ?? null,
      });
    }
    const today = recentReadings[recentReadings.length - 1]!;
    const signs = illnessSignsForDay(
      { hrvNightMs: today.hrvMs, restingHrBpm: today.restingHrBpm, respirationBrpm: today.respirationBrpm },
      baselines,
    );
    const { alerts, skipped } = evaluateAlerts({
      date,
      recentReadings,
      baselines,
      illnessSigns: signs.length >= ALERTS.illnessSigns.minSigns,
    });
    result.push({
      date,
      bands: {
        hrv: band(baselines.lnHrv, Math.exp),
        restingHr: band(baselines.restingHr),
        respiration: band(baselines.respiration),
      },
      alerts,
      skipped,
    });
  }
  return result;
}
