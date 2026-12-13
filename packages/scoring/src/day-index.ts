// Chỉ mục ngày dùng chung cho các hàm tính điểm theo ngày: đổi `YYYY-MM-DD` sang số ngày và ngược lại.
import type { LocalDate } from "./types.js";

const DAY_MS = 86_400_000;

/** Số ngày từ 1970-01-01; ném `RangeError` tiếng Việt khi sai dạng hoặc không có thật. */
export function dayNumber(date: LocalDate): number {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Ngày tính điểm "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return ms / DAY_MS;
}

export const dateOf = (day: number): LocalDate => new Date(day * DAY_MS).toISOString().slice(0, 10);

/** Một lần cân dùng cho bài không tạ (Garmin hoặc lần khám tự nhập, đã gộp mỗi ngày một số). */
export interface BodyWeightPoint {
  date: LocalDate;
  kg: number;
}

/** Cân nặng của lần cân mới nhất không sau ngày `day` (số ngày); chưa có lần nào thì `null`. */
export function bodyWeightOnDay(weights: readonly BodyWeightPoint[], day: number): number | null {
  const date = dateOf(day);
  let best: BodyWeightPoint | null = null;
  for (const w of weights) {
    if (w.date <= date && Number.isFinite(w.kg) && w.kg > 0 && (best === null || w.date >= best.date)) best = w;
  }
  return best?.kg ?? null;
}

/** Bảng theo ngày, chỉ giữ ngày trong `[lo, hi]` (số ngày); cùng ngày giữ bản sau. */
export function byDay<T extends { date: LocalDate }>(rows: readonly T[], lo: number, hi: number): Map<number, T> {
  const out = new Map<number, T>();
  for (const r of rows) {
    const d = dayNumber(r.date);
    if (d >= lo && d <= hi) out.set(d, r);
  }
  return out;
}
