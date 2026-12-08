import type { ConnectionCheckResult, SourceConnection, SourceErrorCode } from "@kinetiq/contracts";

/** Trạng thái màn 4 (kết quả). Thời điểm là chuỗi ISO lấy thẳng từ hợp đồng. */
export type GarminResultState =
  /** Key đúng, worker đang nạp 28 ngày lịch sử (`historyBackfill` `pending` hoặc `running`). */
  | { kind: "backfilling"; daysLoaded: number; daysTotal: number }
  /** Key đúng, lịch sử đã nạp xong. `lastSyncedAt` null khi chưa có lần đồng bộ thường kỳ nào. */
  | { kind: "connected"; lastSyncedAt: string | null }
  /** Key đúng nhưng nạp lịch sử dừng giữa chừng; worker nạp tiếp ở lần đồng bộ kế. */
  | { kind: "backfill-failed"; daysLoaded: number; daysTotal: number }
  /** Kiểm tra hoặc đồng bộ thất bại; `lastSyncedAt` để nói dữ liệu cũ vẫn còn. */
  | { kind: "error"; code: SourceErrorCode; lastSyncedAt: string | null };

/** Màn cần hiện cho một kết nối, theo thứ tự luồng: hướng dẫn → dán key → đang kiểm tra → kết quả. */
export type GarminScreen =
  | { screen: "guide" }
  | { screen: "checking" }
  | { screen: "result"; state: GarminResultState };

/**
 * Chọn màn từ `SourceConnection` (`GET /api/sources/garmin`). Hàm thuần, không gọi API.
 * - `not_connected` → hướng dẫn tạo key.
 * - `unverified` không kèm mã lỗi → đang kiểm tra; kèm mã lỗi (Garmin bận, bị giới hạn) → kết quả lỗi.
 * - `active` → nạp lịch sử, nạp lỗi, hoặc đã kết nối theo `historyBackfill.status`.
 * - `invalid` → lỗi `INVALID_KEY`; `needs_reauth` → lỗi `KEY_EXPIRED` (khi máy chủ không ghi mã khác).
 */
export function toGarminScreen(connection: SourceConnection): GarminScreen {
  const { status, errorCode, historyBackfill, lastSyncedAt } = connection;
  switch (status) {
    case "not_connected":
      return { screen: "guide" };
    case "unverified":
      return errorCode
        ? { screen: "result", state: { kind: "error", code: errorCode, lastSyncedAt } }
        : { screen: "checking" };
    case "invalid":
      return { screen: "result", state: { kind: "error", code: errorCode ?? "INVALID_KEY", lastSyncedAt } };
    case "needs_reauth":
      return { screen: "result", state: { kind: "error", code: errorCode ?? "KEY_EXPIRED", lastSyncedAt } };
    case "active": {
      if (historyBackfill && (historyBackfill.status === "pending" || historyBackfill.status === "running")) {
        const { daysLoaded, daysTotal } = historyBackfill;
        return { screen: "result", state: { kind: "backfilling", daysLoaded, daysTotal } };
      }
      if (historyBackfill?.status === "failed") {
        const { daysLoaded, daysTotal } = historyBackfill;
        return { screen: "result", state: { kind: "backfill-failed", daysLoaded, daysTotal } };
      }
      return { screen: "result", state: { kind: "connected", lastSyncedAt } };
    }
  }
}

/**
 * Chọn màn từ kết quả "Kiểm tra kết nối" (`PUT /api/sources/garmin`, `POST …/check`). `ok = false`
 * luôn ra màn lỗi theo `errorCode` của kết quả, kể cả khi `connection.status` vẫn là `active`.
 */
export function screenFromCheckResult(result: ConnectionCheckResult): GarminScreen {
  if (!result.ok && result.errorCode) {
    return {
      screen: "result",
      state: { kind: "error", code: result.errorCode, lastSyncedAt: result.connection.lastSyncedAt },
    };
  }
  return toGarminScreen(result.connection);
}
