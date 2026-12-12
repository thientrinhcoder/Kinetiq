import { EMPTY_VALUE, isFiniteNumber, MINUS_SIGN } from "./constants";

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

/**
 * Chênh lệch thời lượng có dấu: +12 phút → `+12p`, −65 phút → `−1g05p` (dấu trừ U+2212). Làm tròn tới
 * phút; làm tròn về 0 thì `0p`, không dấu. Không hợp lệ → `—`.
 */
export function formatDurationDelta(minutes: number | null | undefined): string {
  if (!isFiniteNumber(minutes)) return EMPTY_VALUE;
  const rounded = Math.round(minutes);
  if (rounded === 0) return "0p";
  return `${rounded > 0 ? "+" : MINUS_SIGN}${formatDuration(Math.abs(rounded))}`;
}
