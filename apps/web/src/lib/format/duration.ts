import { EMPTY_VALUE, isFiniteNumber } from "./constants";

/**
 * Thời lượng dạng rút gọn: 432 phút → `7g12p`, 45 phút → `45p`, 0 → `0p`.
 * Làm tròn tới phút gần nhất; số âm hoặc không hợp lệ → `—`.
 */
export function formatDuration(minutes: number | null | undefined): string {
  if (!isFiniteNumber(minutes) || minutes < 0) return EMPTY_VALUE;
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}p`;
  return `${hours}g${String(rest).padStart(2, "0")}p`;
}
