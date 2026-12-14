// Nền nhịp nghỉ và nhịp cao nhất 28 ngày "đầy đủ" của từng ngày trong chuỗi tải dài (Spec §7, §19.1).
//
// Cửa sổ 32 ngày của `scoreDay` cắt nền của các ngày đầu cửa sổ, nên TRIMP tính lại ở đó khác TRIMP mà chính ngày đó
// đã dùng khi được tính ở ngày của nó. Chuỗi tải dài thì dựng nền từ dữ liệu đọc rộng hơn (`baselineFrom` của lớp
// đọc: 28 ngày trước đầu chuỗi), để một ngày cho cùng TRIMP dù tính lại ở ngày nào.
import { computeBaseline } from "./baseline.js";
import { byDay, dateOf } from "./day-index.js";
import { BASELINE } from "./params/v1.js";
import type { ScoreDayInput } from "./score-day.js";
import type { BaselineValue } from "./types.js";
import { validateDay } from "./validate.js";

export interface FullBaselineContext {
  /** Nhịp nghỉ nền (μ của nền 28 ngày trước ngày `d`); `null` khi chưa có giá trị nào. */
  restingHrAt(d: number): number | null;
  /** Nhịp cao nhất 28 ngày trước ngày `d` (dự phòng HRmax); `null` khi không có mẫu nào. */
  maxHr28At(d: number): number | null;
}

/** Nền cho mọi ngày trong `[lo, today]`, dựng từ dữ liệu trong `[lo − 28, today]`. */
export function fullBaselineContext(input: ScoreDayInput, lo: number, today: number): FullBaselineContext {
  const from = lo - BASELINE.windowDays;
  const sleeps = byDay(input.sleeps, from, today + 1);
  const metrics = byDay(input.metrics, from, today + 1);
  const resting: BaselineValue[] = [];
  for (let d = from; d <= today; d += 1) {
    const value = validateDay({
      mainSleep: sleeps.get(d) ? { asleepMin: sleeps.get(d)!.asleepMin } : null,
      hrvNightMs: metrics.get(d)?.hrvNightMs ?? null,
      restingHrBpm: metrics.get(d)?.restingHrBpm ?? null,
      respirationBrpm: sleeps.get(d)?.respirationBrpm ?? null,
      sick: input.sickDates?.has(dateOf(d)) === true,
    }).baseline.restingHr;
    if (value !== null) resting.push({ date: dateOf(d), value });
  }
  const maxHr = new Map<number, number>();
  for (const [d, row] of byDay(input.dailyMaxHr, from, today)) maxHr.set(d, row.bpm);
  return {
    restingHrAt: (d) => computeBaseline(resting, dateOf(d), BASELINE.sigmaFloor.restingHr).mu,
    maxHr28At: (d) => {
      let best: number | null = null;
      for (let k = d - BASELINE.windowDays; k < d; k += 1) {
        const bpm = maxHr.get(k);
        if (bpm !== undefined && Number.isFinite(bpm) && (best === null || bpm > best)) best = bpm;
      }
      return best;
    },
  };
}
