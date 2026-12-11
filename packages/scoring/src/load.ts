// Tải luyện tập (Spec §7):
//   L_D = TRIMP của ngày D (0 nếu không vận động); Cấp tính = EWMA_7(L), Mãn tính = EWMA_28(L);
//   ACWR = Cấp tính / max(Mãn tính, 10); Chênh 7/28 (%) = (ACWR − 1) × 100;
//   Độ đơn điệu = trung bình L 7 ngày / độ lệch chuẩn L 7 ngày (Foster 1998).
// Nhãn theo quyết định 11/12/2026: < 0,8 đang giảm; 0,8–1,3 (gồm hai biên) tối ưu; (1,3; 1,5] cao;
// > 1,5 tăng quá nhanh. Chỉ dùng để gợi ý điều chỉnh, không cảnh báo chấn thương.
import { ewmaLast } from "./ewma.js";
import { LOAD } from "./params/v1.js";
import type { LoadBand, LoadResult } from "./types.js";

/** Nhãn tải theo ACWR. Ném `RangeError` khi ACWR âm hoặc không hữu hạn. */
export function loadBand(acwr: number): LoadBand {
  if (!Number.isFinite(acwr) || acwr < 0) throw new RangeError(`ACWR phải là số hữu hạn không âm, nhận ${acwr}.`);
  if (acwr < LOAD.bands.decreasingBelow) return "decreasing";
  if (acwr <= LOAD.bands.optimalMax) return "optimal";
  if (acwr <= LOAD.bands.highMax) return "high";
  return "too_fast";
}

/**
 * Độ đơn điệu của tối đa `LOAD.monotonyDays` ngày cuối `trimpByDay`: trung bình / độ lệch chuẩn tổng
 * thể (chia cho số ngày, vì 7 ngày là toàn bộ tuần đang xét). `null` khi chuỗi rỗng hoặc độ lệch = 0.
 */
export function monotony(trimpByDay: readonly number[]): number | null {
  const week = trimpByDay.slice(-LOAD.monotonyDays);
  if (week.length === 0) return null;
  const mean = week.reduce((s, x) => s + x, 0) / week.length;
  const variance = week.reduce((s, x) => s + (x - mean) ** 2, 0) / week.length;
  const sd = Math.sqrt(variance);
  return sd === 0 ? null : mean / sd;
}

/**
 * Tải 7/28 ngày từ chuỗi TRIMP theo ngày (cũ trước, mới sau, ngày liền nhau, ngày không vận động = 0;
 * phần tử cuối là ngày tính). `null` khi chuỗi rỗng. Ném `RangeError` khi TRIMP âm hoặc không hữu hạn.
 */
export function computeLoad(trimpByDay: readonly number[]): LoadResult | null {
  const acute = ewmaLast(trimpByDay, LOAD.acuteDays);
  const chronic = ewmaLast(trimpByDay, LOAD.chronicDays);
  if (acute === null || chronic === null) return null;
  const acwr = acute / Math.max(chronic, LOAD.chronicFloor);
  return {
    acute,
    chronic,
    acwr,
    diffPct: (acwr - 1) * 100,
    band: loadBand(acwr),
    monotony: monotony(trimpByDay),
  };
}
