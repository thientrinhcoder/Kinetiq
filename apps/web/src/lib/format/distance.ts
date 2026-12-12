import { EMPTY_VALUE, isFiniteNumber } from "./constants";
import { formatNumber } from "./number";

const METERS_PER_KM = 1000;

/** Quãng đường từ mét: 5240 → `5,2 km`, một chữ số thập phân. Âm hoặc không hợp lệ → `—`. */
export function formatDistance(meters: number | null | undefined): string {
  if (!isFiniteNumber(meters) || meters < 0) return EMPTY_VALUE;
  return `${formatNumber(meters / METERS_PER_KM, { fractionDigits: 1 })} km`;
}

/** Số giây cho một ki lô mét từ tốc độ m/s, làm tròn tới giây; `null` khi tốc độ không dương. */
export function paceSecondsPerKm(metersPerSecond: number | null | undefined): number | null {
  if (!isFiniteNumber(metersPerSecond) || metersPerSecond <= 0) return null;
  return Math.round(METERS_PER_KM / metersPerSecond);
}

/** Tốc độ trung bình theo phút mỗi ki lô mét từ m/s: 3,01 → `5:32/km`. Không dương hoặc không hợp lệ → `—`. */
export function formatPace(metersPerSecond: number | null | undefined): string {
  const seconds = paceSecondsPerKm(metersPerSecond);
  if (seconds === null) return EMPTY_VALUE;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}/km`;
}
