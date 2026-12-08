import { SYNC_COOLDOWN_SEC } from "@kinetiq/contracts";
import { formatDate, formatTime, toVnDateKey } from "@/lib/format";
import { describeCountdown } from "./countdown";

/** Lời hiển thị của nút "Đồng bộ ngay". Mô tả: docs/design/sync-button.md. */
export const SYNC_MESSAGES = {
  syncNow: "Đồng bộ ngay",
  running: "Đang đồng bộ…",
  retry: "Thử lại",
  /** Nút trong thời gian chờ: "Thử lại sau 04:12"; số do `formatCountdown` sinh. */
  retryAfterPrefix: "Thử lại sau",
  neverSynced: "Chưa đồng bộ lần nào",
  cooldownHint: `Đồng bộ thủ công cách nhau ${SYNC_COOLDOWN_SEC / 60} phút.`,
  failedTitle: "Chưa đồng bộ được",
  /** Dùng khi máy chủ không gửi lời lỗi (mất mạng, lỗi không nhận ra). */
  failedFallback: "Máy chủ Kinetiq chưa phản hồi. Dữ liệu đang hiện vẫn an toàn, hãy thử lại sau ít phút.",
  announceRunning: "Đang đồng bộ dữ liệu Garmin…",
  announceDone: (lastSync: string) => `Đồng bộ xong. ${lastSync}.`,
  announceCooldown: (seconds: number) => `Bạn vừa đồng bộ. Có thể đồng bộ lại sau ${describeCountdown(seconds)}.`,
  announceReady: "Đã có thể đồng bộ lại.",
} as const;

/**
 * Dòng mốc thời gian: cùng ngày (giờ Việt Nam) → `Cập nhật lúc 14:02`; ngày khác →
 * `Cập nhật lúc 22:45, 07/12/2026`; chưa có hoặc hỏng → `Chưa đồng bộ lần nào`.
 */
export function describeLastSync(lastSucceededAt: string | null, nowMs: number): string {
  const at = lastSucceededAt === null ? Number.NaN : Date.parse(lastSucceededAt);
  if (Number.isNaN(at)) return SYNC_MESSAGES.neverSynced;
  const time = formatTime(at);
  return toVnDateKey(at) === toVnDateKey(nowMs) ? `Cập nhật lúc ${time}` : `Cập nhật lúc ${time}, ${formatDate(at)}`;
}

/** Trạng thái nhìn thấy của nút; `cooldown` hết giờ được coi là `idle`. */
export type SyncViewKind = "idle" | "running" | "cooldown" | "failed";

/**
 * Câu đọc qua vùng sống khi trạng thái nhìn thấy đổi. `failed` trả chuỗi rỗng vì khối lỗi
 * `role="alert"` tự đọc. Không đọc từng nhịp đếm lùi.
 */
export function syncAnnouncement(
  previous: SyncViewKind,
  next: SyncViewKind,
  detail: { lastSync: string; cooldownSec: number },
): string {
  switch (next) {
    case "running":
      return SYNC_MESSAGES.announceRunning;
    case "cooldown":
      return SYNC_MESSAGES.announceCooldown(detail.cooldownSec);
    case "failed":
      return "";
    case "idle":
      if (previous === "running") return SYNC_MESSAGES.announceDone(detail.lastSync);
      if (previous === "cooldown") return SYNC_MESSAGES.announceReady;
      return "";
  }
}
