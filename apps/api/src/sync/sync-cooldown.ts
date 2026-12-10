// Phần thuần của đồng bộ thủ công: tính giãn cách 5 phút và dựng `SyncRun` theo hợp đồng.
import { HttpException, HttpStatus } from "@nestjs/common";
import {
  SYNC_COOLDOWN_SEC,
  SyncRunSchema,
  type SyncCooldownError,
  type SyncRun,
} from "@kinetiq/contracts";

/** Giãn cách hiện tại của một người với một nguồn, tính từ lần đồng bộ thủ công gần nhất. */
export interface Cooldown {
  /** Số giây còn phải chờ, 0..300. */
  remainingSec: number;
  /** `requested_at` của lần thủ công gần nhất + 5 phút; `null` khi chưa từng bấm. */
  nextAllowedAt: Date | null;
}

export const NO_COOLDOWN: Cooldown = { remainingSec: 0, nextAllowedAt: null };

/**
 * Giãn cách từ lần thủ công gần nhất. `elapsedSec` đo bằng đồng hồ Postgres (`now() - requested_at`) để
 * không phụ thuộc giờ máy API; âm (đồng hồ transaction sớm hơn dòng vừa ghi) coi như 0.
 */
export function computeCooldown(lastManual: { requestedAt: Date; elapsedSec: number } | undefined): Cooldown {
  if (!lastManual) return NO_COOLDOWN;
  const elapsed = Math.max(0, lastManual.elapsedSec);
  const remainingSec = Math.min(SYNC_COOLDOWN_SEC, Math.max(0, Math.ceil(SYNC_COOLDOWN_SEC - elapsed)));
  return { remainingSec, nextAllowedAt: new Date(lastManual.requestedAt.getTime() + SYNC_COOLDOWN_SEC * 1000) };
}

/** `mm:ss` cho lời nhắc "Thử lại sau 04:12". */
export function formatWait(seconds: number): string {
  const s = Math.max(0, Math.trunc(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** 429 theo `SyncCooldownErrorSchema`; bộ lọc lỗi đặt header `Retry-After` bằng `retryAfterSec`. */
export class SyncCooldownException extends HttpException {
  constructor(cooldown: Cooldown) {
    const retryAfterSec = Math.max(1, cooldown.remainingSec);
    const nextAllowedAt = cooldown.nextAllowedAt ?? new Date(Date.now() + retryAfterSec * 1000);
    const body: SyncCooldownError = {
      error: {
        code: "RATE_LIMITED",
        message: `Bạn vừa đồng bộ. Thử lại sau ${formatWait(retryAfterSec)}.`,
        retryAfterSec,
        nextAllowedAt: nextAllowedAt.toISOString(),
      },
    };
    super(body, HttpStatus.TOO_MANY_REQUESTS);
  }
}

/** Dòng `sync_runs` ở dạng cần để dựng `SyncRun`. */
export interface SyncRunRow {
  id: string;
  source: string;
  status: string;
  requestedAt: Date;
  finishedAt: Date | null;
  errorMessage: string | null;
}

/** Lời mặc định khi dòng `failed` thiếu `error_message` (hợp đồng đòi có lời khi thất bại). */
export const DEFAULT_FAILED_MESSAGE = "Đồng bộ thất bại, vui lòng thử lại sau.";

/**
 * `SyncRun` từ một dòng và giãn cách hiện tại của chủ dòng. `nextAllowedAt` là lúc được bấm lần kế tiếp;
 * chưa từng bấm thủ công thì là `now` (được bấm ngay).
 */
export function toSyncRun(row: SyncRunRow, cooldown: Cooldown, now: Date = new Date()): SyncRun {
  const failed = row.status === "failed";
  return SyncRunSchema.parse({
    runId: row.id,
    source: row.source,
    status: row.status,
    requestedAt: row.requestedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    errorMessage: failed ? (row.errorMessage?.trim() || DEFAULT_FAILED_MESSAGE) : null,
    // Worker đưa dòng về `queued` kèm lời hẹn thử lại khi nguồn trả 429 (xem worker rate-limit-backoff).
    retryNotice: row.status === "queued" ? row.errorMessage?.trim() || null : null,
    cooldownRemainingSec: cooldown.remainingSec,
    nextAllowedAt: (cooldown.nextAllowedAt ?? now).toISOString(),
  });
}
