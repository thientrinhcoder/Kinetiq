// Chính sách lùi thời gian khi nguồn trả 429: chờ đúng `Retry-After` rồi thử lại job của riêng người đó,
// có trần số lần và trần thời gian chờ. Phần thuần, không phụ thuộc pg-boss hay database.
import { RATE_LIMIT_DEFAULT_WAIT_SEC } from "@kinetiq/sources";

/** Số lần thử lại tối đa sau 429 cho một lần đồng bộ (một mốc, một lần bấm "Đồng bộ ngay"). */
export const RATE_LIMIT_MAX_RETRIES = 3;

/**
 * Chờ lâu nhất cho một lần thử lại. `Retry-After` dài hơn thì dừng lần đồng bộ này thay vì giữ job hàng
 * giờ: mốc đồng bộ kế tiếp cách tối đa 4 giờ sẽ kéo lại cùng cửa sổ 3 ngày. Ngắn hơn ngưỡng coi dòng
 * `sync_runs` là bị bỏ rơi (`STALE_RUN_AFTER_SEC`) để dòng đang chờ không bị dọn nhầm.
 */
export const RATE_LIMIT_MAX_WAIT_SEC = 15 * 60;

/** Chờ ít nhất 2 giây (giãn cách tối thiểu giữa hai lời gọi Garmin cùng key), kể cả khi nguồn báo 0. */
export const RATE_LIMIT_MIN_WAIT_SEC = 2;

export type RateLimitDecision =
  | {
      kind: "retry";
      /** Lần thử lại này, 1..`RATE_LIMIT_MAX_RETRIES`. */
      attempt: number;
      delaySec: number;
      /** Lời tiếng Việt cho dòng `sync_runs` trong lúc chờ. */
      message: string;
    }
  | { kind: "give-up"; message: string };

/** Thời gian chờ cho lời nhắn: `45 giây`, `2 phút` (làm tròn lên theo phút). */
function formatWait(seconds: number): string {
  if (seconds < 60) return `${seconds} giây`;
  return `${Math.ceil(seconds / 60)} phút`;
}

export const messageRetryScheduled = (attempt: number, delaySec: number): string =>
  `Garmin đang giới hạn số lần gọi. Kinetiq sẽ tự thử lại sau ${formatWait(delaySec)} ` +
  `(lần ${attempt}/${RATE_LIMIT_MAX_RETRIES}); bạn không cần làm gì thêm.`;

export const MESSAGE_RETRIES_EXHAUSTED =
  `Garmin vẫn giới hạn số lần gọi sau ${RATE_LIMIT_MAX_RETRIES} lần thử lại nên Kinetiq dừng lần đồng bộ này. ` +
  "Dữ liệu sẽ được kéo lại ở mốc đồng bộ kế tiếp; bạn cũng có thể bấm Đồng bộ ngay sau ít phút.";

export const messageWaitTooLong = (retryAfterSec: number): string =>
  `Garmin yêu cầu chờ khoảng ${formatWait(retryAfterSec)} trước khi gọi lại nên Kinetiq dừng lần đồng bộ này. ` +
  "Dữ liệu sẽ được kéo lại ở mốc đồng bộ kế tiếp.";

export const MESSAGE_RETRY_NOT_QUEUED =
  "Garmin đang giới hạn số lần gọi và Kinetiq chưa xếp được lần thử lại. " +
  "Dữ liệu sẽ được kéo lại ở mốc đồng bộ kế tiếp; bạn cũng có thể bấm Đồng bộ ngay sau ít phút.";

/**
 * Quyết định sau một lần bị 429.
 * - `previousAttempts`: số lần đã thử lại trước lần này (0 ở job đầu). Giá trị hỏng (không phải số
 *   nguyên không âm) coi như đã hết lượt để không lặp vô hạn.
 * - `retryAfterSec`: số giây nguồn yêu cầu; thiếu thì `RATE_LIMIT_DEFAULT_WAIT_SEC`.
 */
export function planRateLimitRetry(previousAttempts: number, retryAfterSec: number | undefined): RateLimitDecision {
  const done = Number.isInteger(previousAttempts) && previousAttempts >= 0 ? previousAttempts : RATE_LIMIT_MAX_RETRIES;
  if (done >= RATE_LIMIT_MAX_RETRIES) return { kind: "give-up", message: MESSAGE_RETRIES_EXHAUSTED };

  const requested =
    retryAfterSec !== undefined && Number.isFinite(retryAfterSec) ? Math.ceil(retryAfterSec) : RATE_LIMIT_DEFAULT_WAIT_SEC;
  if (requested > RATE_LIMIT_MAX_WAIT_SEC) return { kind: "give-up", message: messageWaitTooLong(requested) };

  const attempt = done + 1;
  const delaySec = Math.max(RATE_LIMIT_MIN_WAIT_SEC, requested);
  return { kind: "retry", attempt, delaySec, message: messageRetryScheduled(attempt, delaySec) };
}
