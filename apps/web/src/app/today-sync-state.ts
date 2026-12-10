import type { SyncRun, SyncStatus } from "@kinetiq/contracts";
import type { SyncButtonState } from "@/components/sync/sync-button";
import { isApiClientError } from "@/lib/api";

/** Nhịp hỏi lại `GET /api/sync/:runId` khi lần đồng bộ đang chạy. */
export const SYNC_POLL_MS = 2000;
/** Hỏi quá thời gian này (tính từ lúc bắt đầu theo dõi) mà lần chạy chưa xong thì thôi hỏi và báo lỗi. */
export const SYNC_POLL_TIMEOUT_MS = 90_000;
/** Số lần hỏi lỗi liên tiếp (mạng chập chờn, 5xx) trước khi thôi hỏi và báo lỗi. */
export const SYNC_POLL_MAX_FAILURES = 3;

export const SYNC_TIMEOUT_MESSAGE =
  "Lần đồng bộ lâu hơn thường lệ. Kinetiq vẫn chạy tiếp ở nền, hãy mở lại màn này sau ít phút để xem dữ liệu mới.";

/** Lần chạy chưa kết thúc (`queued` hoặc `running`): phải hỏi lại. */
export function isRunActive(run: Pick<SyncRun, "status">): boolean {
  return run.status === "queued" || run.status === "running";
}

/** Chỉ giữ thời gian chờ còn lại khi > 0, để nút đếm lùi thay vì cho bấm rồi nhận 429. */
function waitSec(seconds: number): number | undefined {
  return seconds > 0 ? seconds : undefined;
}

/**
 * Trạng thái nút từ một lần chạy: `queued`/`running` → `running`; `succeeded` → `idle` với mốc
 * `finishedAt` (không có thì giữ mốc cũ); `failed` → `failed` với `errorMessage` và thời gian chờ còn lại.
 */
export function stateFromRun(run: SyncRun, lastSucceededAt: string | null): SyncButtonState {
  switch (run.status) {
    case "queued":
    case "running":
      return { kind: "running", lastSucceededAt, retryNotice: run.retryNotice };
    case "succeeded":
      return { kind: "idle", lastSucceededAt: run.finishedAt ?? lastSucceededAt };
    case "failed":
      return {
        kind: "failed",
        lastSucceededAt,
        message: run.errorMessage,
        retryAfterSec: waitSec(run.cooldownRemainingSec),
      };
  }
}

/**
 * Trạng thái nút lúc mở màn từ `GET /api/sync/status`. Lần chạy thành công gần đây không chuyển sang
 * đếm lùi (vừa xong mà thấy "Thử lại sau 04:57" dễ hiểu nhầm là lỗi): đếm lùi chỉ hiện khi bấm và nhận 429.
 */
export function stateFromStatus(status: SyncStatus): SyncButtonState {
  const { latestRun, lastSucceededAt } = status;
  if (latestRun === null || latestRun.status === "succeeded") return { kind: "idle", lastSucceededAt };
  if (latestRun.status === "failed") {
    return {
      kind: "failed",
      lastSucceededAt,
      message: latestRun.errorMessage,
      retryAfterSec: waitSec(status.cooldownRemainingSec),
    };
  }
  return { kind: "running", lastSucceededAt, retryNotice: latestRun.retryNotice };
}

/**
 * Lời lỗi hiện dưới nút khi gọi API hỏng. 5xx và lệch hợp đồng trả `null` để nút dùng lời mặc định
 * "Máy chủ Kinetiq chưa phản hồi…"; còn lại dùng `userMessage` tiếng Việt của lỗi.
 */
export function syncErrorMessage(error: unknown): string | null {
  if (!isApiClientError(error)) return null;
  if (error.kind === "contract") return null;
  if (error.kind === "http" && (error.status === undefined || error.status >= 500)) return null;
  return error.userMessage;
}

/** Trạng thái nút khi `POST /api/sync` hoặc lần hỏi lại ném lỗi. 429 có số giây chờ → đếm lùi. */
export function stateFromSyncError(error: unknown, lastSucceededAt: string | null): SyncButtonState {
  if (isApiClientError(error) && error.kind === "rate_limited" && error.retryAfterSec !== undefined && error.retryAfterSec > 0) {
    return { kind: "cooldown", lastSucceededAt, retryAfterSec: error.retryAfterSec };
  }
  return { kind: "failed", lastSucceededAt, message: syncErrorMessage(error) };
}

/** Hết `SYNC_POLL_TIMEOUT_MS` mà lần chạy chưa xong; giữ thời gian chờ của lần hỏi cuối nếu có. */
export function timedOutState(lastSucceededAt: string | null, lastRun: SyncRun | null): SyncButtonState {
  return {
    kind: "failed",
    lastSucceededAt,
    message: SYNC_TIMEOUT_MESSAGE,
    retryAfterSec: lastRun ? waitSec(lastRun.cooldownRemainingSec) : undefined,
  };
}
