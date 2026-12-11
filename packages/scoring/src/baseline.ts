// Nền cá nhân của một chỉ số sinh lý (Spec §2.2):
//   cửa sổ = 28 ngày sinh lý trước D (không gồm D), bỏ giá trị `excluded` (ngày ốm, dữ liệu không hợp lệ)
//   μ = trung vị;  σ = max(1,4826 × MAD, sàn);  z = clamp((x − μ) / σ, −3, 3)
// Giai đoạn hiệu chỉnh theo số giá trị hợp lệ n: 0–6 learning, 7–13 provisional (sàn nhân 1,5), ≥ 14 full.
import { BASELINE } from "./params/v1.js";
import type { BaselineStats, BaselineValue, CalibrationStage, LocalDate } from "./types.js";

const DAY_MS = 86_400_000;

/** Số ngày từ 1970-01-01 của ngày `YYYY-MM-DD`; ném `RangeError` khi sai dạng hoặc không có thật. */
function dayNumber(date: LocalDate, label: string): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`${label} "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return ms / DAY_MS;
}

/** Trung vị; ném `RangeError` khi mảng rỗng. */
export function median(values: readonly number[]): number {
  if (values.length === 0) throw new RangeError("Không tính được trung vị của dãy rỗng.");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** MAD = trung vị của |x − center|. */
export function medianAbsoluteDeviation(values: readonly number[], center: number): number {
  return median(values.map((x) => Math.abs(x - center)));
}

/** Giai đoạn hiệu chỉnh theo số giá trị hợp lệ `n`. */
export function calibrationStage(n: number): CalibrationStage {
  if (n >= BASELINE.fullMinDays) return "full";
  if (n >= BASELINE.provisionalMinDays) return "provisional";
  return "learning";
}

/**
 * Nền của ngày `date` từ `values` (mọi ngày đã có, không cần lọc trước). Chỉ dùng giá trị có ngày trong
 * `[date − 28, date − 1]` và không `excluded`; cùng ngày xuất hiện nhiều lần thì giữ bản sau.
 * `sigmaFloor` là sàn σ của chỉ số (`BASELINE.sigmaFloor`), cùng đơn vị với giá trị (ln ms cho HRV).
 */
export function computeBaseline(values: readonly BaselineValue[], date: LocalDate, sigmaFloor: number): BaselineStats {
  const today = dayNumber(date, "Ngày tính nền");
  if (!Number.isFinite(sigmaFloor) || sigmaFloor < 0) {
    throw new RangeError(`Sàn σ phải là số hữu hạn không âm, nhận ${sigmaFloor}.`);
  }
  const byDate = new Map<LocalDate, BaselineValue>();
  for (const v of values) {
    const day = dayNumber(v.date, "Ngày của giá trị nền");
    if (day >= today || day < today - BASELINE.windowDays) continue;
    byDate.set(v.date, v);
  }
  const window: number[] = [];
  for (const v of byDate.values()) {
    if (v.excluded) continue;
    if (!Number.isFinite(v.value)) {
      throw new RangeError(`Giá trị nền ngày ${v.date} phải là số hữu hạn, nhận ${v.value}.`);
    }
    window.push(v.value);
  }

  const n = window.length;
  const stage = calibrationStage(n);
  if (n === 0) return { n, stage, mu: null, sigma: null };
  const mu = median(window);
  const floor = stage === "provisional" ? sigmaFloor * BASELINE.provisionalFloorMultiplier : sigmaFloor;
  const sigma = Math.max(BASELINE.madToSigma * medianAbsoluteDeviation(window, mu), floor);
  return { n, stage, mu, sigma };
}

/** z = clamp((x − μ) / σ, −3, 3); `null` khi nền chưa có giá trị nào. */
export function zScore(x: number, stats: BaselineStats): number | null {
  if (!Number.isFinite(x)) throw new RangeError(`Giá trị cần tính z phải là số hữu hạn, nhận ${x}.`);
  if (stats.mu === null || stats.sigma === null) return null;
  // σ = 0 chỉ xảy ra khi sàn = 0 và mọi giá trị bằng nhau: lệch dấu nào thì kẹp về biên đó.
  const raw = stats.sigma > 0 ? (x - stats.mu) / stats.sigma : Math.sign(x - stats.mu) * Infinity || 0;
  return Math.min(BASELINE.zClamp, Math.max(-BASELINE.zClamp, raw));
}
