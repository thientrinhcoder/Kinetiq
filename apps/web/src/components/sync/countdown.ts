// Hàm thuần cho thời gian chờ giữa hai lần "Đồng bộ ngay". Không đọc đồng hồ máy; nơi gọi truyền `now`.

/** Số giây chờ hợp lệ, làm tròn lên để không bao giờ hiện 00:00 khi vẫn còn phải chờ. */
function wholeSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.ceil(seconds);
}

const pad2 = (value: number) => String(value).padStart(2, "0");

/** Thời gian chờ dạng `mm:ss` cho nút: 252 → `04:12`, 300 → `05:00`. Không hợp lệ → `00:00`. */
export function formatCountdown(seconds: number): string {
  const total = wholeSeconds(seconds);
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/** Cùng thời gian chờ, nói thành lời cho trình đọc màn hình: 252 → `4 phút 12 giây`. */
export function describeCountdown(seconds: number): string {
  const total = wholeSeconds(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  if (minutes === 0) return `${rest} giây`;
  return rest === 0 ? `${minutes} phút` : `${minutes} phút ${rest} giây`;
}

/**
 * Số giây còn chờ, tính từ lúc nhận trạng thái theo đồng hồ máy. Dùng khoảng đã trôi qua thay vì
 * `nextAllowedAt` để không lệch khi đồng hồ điện thoại khác đồng hồ máy chủ.
 */
export function remainingSeconds(totalSec: number, startedAtMs: number, nowMs: number): number {
  const elapsedMs = Math.max(0, nowMs - startedAtMs);
  return wholeSeconds((wholeSeconds(totalSec) * 1000 - elapsedMs) / 1000);
}
