// Trạng thái kết nối nguồn trong `source_connections` (không giải mã key): đọc, ghi kết quả kiểm tra,
// chuyển `needs_reauth`, xoá. Gọi bên trong `withUserContext` của chính người sở hữu kết nối.
import { and, eq, max, ne, sql } from "drizzle-orm";
import {
  connectionStatuses,
  sourceConnections,
  sourceErrorCodes,
  syncRuns,
  type ConnectionStatus,
  type SourceErrorCodeValue,
} from "./schema/health.js";
import type { SourceKeyRef } from "./source-keys.js";
import type { UserTransaction } from "./with-user-context.js";

export interface SourceConnectionState {
  status: ConnectionStatus;
  lastCheckedAt: Date | null;
  lastErrorCode: SourceErrorCodeValue | null;
  /** Lần đồng bộ thành công gần nhất (`sync_runs.finished_at`, trừ khúc nạp lịch sử cũ), null khi chưa có. */
  lastSyncedAt: Date | null;
  /** IV của key đang lưu; đổi mỗi lần lưu key, dùng để biết key có bị thay giữa hai transaction. */
  keyIv: Buffer;
}

function ownRow(ref: SourceKeyRef) {
  return and(eq(sourceConnections.userId, ref.userId), eq(sourceConnections.source, ref.source));
}

function asStatus(value: string): ConnectionStatus {
  if (!connectionStatuses.includes(value as ConnectionStatus)) {
    throw new Error(`source_connections có status không hợp lệ "${value}"`);
  }
  return value as ConnectionStatus;
}

function asErrorCode(value: string | null): SourceErrorCodeValue | null {
  if (value === null) return null;
  if (!sourceErrorCodes.includes(value as SourceErrorCodeValue)) {
    throw new Error(`source_connections có last_error_code không hợp lệ "${value}"`);
  }
  return value as SourceErrorCodeValue;
}

/**
 * Trạng thái kết nối của `(userId, source)`; `null` khi chưa có dòng. Luôn lọc theo `userId` của
 * tham số: Admin đọc được mọi dòng qua RLS nhưng chỉ nhận kết nối của chính mình ở đây.
 */
export async function readSourceConnectionState(
  tx: UserTransaction,
  ref: SourceKeyRef,
): Promise<SourceConnectionState | null> {
  const [row] = await tx
    .select({
      status: sourceConnections.status,
      lastCheckedAt: sourceConnections.lastCheckedAt,
      lastErrorCode: sourceConnections.lastErrorCode,
      keyIv: sourceConnections.keyIv,
    })
    .from(sourceConnections)
    .where(ownRow(ref))
    .limit(1);
  if (!row) return null;
  const [synced] = await tx
    .select({ at: max(syncRuns.finishedAt) })
    .from(syncRuns)
    .where(
      and(
        eq(syncRuns.userId, ref.userId),
        eq(syncRuns.source, ref.source),
        eq(syncRuns.status, "succeeded"),
        ne(syncRuns.trigger, "history"),
      ),
    );
  return {
    status: asStatus(row.status),
    lastCheckedAt: row.lastCheckedAt,
    lastErrorCode: asErrorCode(row.lastErrorCode),
    lastSyncedAt: synced?.at ?? null,
    keyIv: row.keyIv,
  };
}

export interface RecordSourceCheckInput extends SourceKeyRef {
  /** IV của key đã được kiểm; key bị thay trong lúc kiểm thì kết quả cũ không ghi đè dòng mới. */
  keyIv: Buffer;
  status: ConnectionStatus;
  errorCode: SourceErrorCodeValue | null;
  checkedAt: Date;
}

/** Ghi kết quả kiểm tra kết nối. Trả `false` khi dòng đã bị xoá hoặc key đã được thay trong lúc kiểm. */
export async function recordSourceCheck(tx: UserTransaction, input: RecordSourceCheckInput): Promise<boolean> {
  const updated = await tx
    .update(sourceConnections)
    .set({
      status: input.status,
      lastErrorCode: input.errorCode,
      lastCheckedAt: input.checkedAt,
      updatedAt: sql`now()`,
    })
    .where(and(ownRow(input), eq(sourceConnections.keyIv, input.keyIv)))
    .returning({ id: sourceConnections.id });
  return updated.length > 0;
}

/**
 * Worker gọi khi đổi key lấy token bị nguồn trả 401/403 với kết nối đang `active`: chuyển sang
 * `needs_reauth`, `last_error_code = 'KEY_EXPIRED'`. Chỉ đổi dòng đang `active`, nên gọi lặp lại không
 * đổi gì thêm. Trả `true` khi lần gọi này đổi trạng thái. Người gọi dừng đồng bộ của người đó ngay,
 * không thử lại; `list_sync_targets()` không còn trả người đó cho tới khi họ dán key mới.
 */
export async function markSourceNeedsReauth(tx: UserTransaction, ref: SourceKeyRef): Promise<boolean> {
  const needsReauth: ConnectionStatus = "needs_reauth";
  const keyExpired: SourceErrorCodeValue = "KEY_EXPIRED";
  const active: ConnectionStatus = "active";
  const updated = await tx
    .update(sourceConnections)
    .set({ status: needsReauth, lastErrorCode: keyExpired, lastCheckedAt: sql`now()`, updatedAt: sql`now()` })
    .where(and(ownRow(ref), eq(sourceConnections.status, active)))
    .returning({ id: sourceConnections.id });
  return updated.length > 0;
}

/** Xoá kết nối (cả key mã hoá) của `(userId, source)`. Trả `true` khi có dòng bị xoá. */
export async function deleteSourceConnection(tx: UserTransaction, ref: SourceKeyRef): Promise<boolean> {
  const removed = await tx.delete(sourceConnections).where(ownRow(ref)).returning({ id: sourceConnections.id });
  return removed.length > 0;
}
