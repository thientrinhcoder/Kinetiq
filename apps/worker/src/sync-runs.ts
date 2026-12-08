// Cập nhật trạng thái một dòng `sync_runs` mà API đã tạo (POST /api/sync), luôn trong ngữ cảnh RLS
// của chính chủ dòng. Mọi lệnh lọc thêm `user_id` để không bao giờ chạm dòng của người khác.
import { syncRuns, withUserContext, type Database } from "@kinetiq/db";
import { and, eq, ne, sql } from "drizzle-orm";

export interface SyncRunRef {
  userId: string;
  runId: string;
}

/** Lời lỗi lưu vào `error_message` không vượt độ dài này (đủ cho một câu giải thích). */
export const SYNC_ERROR_MESSAGE_MAX = 500;

function scope(ref: SyncRunRef) {
  return { userId: ref.userId, role: "member" as const };
}

/**
 * `queued` (hoặc `failed` khi pg-boss thử lại) → `running`, đặt `started_at`, xoá kết quả cũ.
 * Trả `false` khi không có dòng để chạy: dòng không tồn tại (API đã xoá vì gửi job lỗi) hoặc đã `succeeded`.
 */
export async function markSyncRunRunning(db: Database, ref: SyncRunRef): Promise<boolean> {
  return withUserContext(db, scope(ref), async (tx) => {
    const rows = await tx
      .update(syncRuns)
      .set({ status: "running", startedAt: sql`now()`, finishedAt: null, errorMessage: null })
      .where(and(eq(syncRuns.id, ref.runId), eq(syncRuns.userId, ref.userId), ne(syncRuns.status, "succeeded")))
      .returning({ id: syncRuns.id });
    return rows.length > 0;
  });
}

/** `running` → `succeeded`, đặt `finished_at`. */
export async function markSyncRunSucceeded(db: Database, ref: SyncRunRef): Promise<void> {
  await withUserContext(db, scope(ref), (tx) =>
    tx
      .update(syncRuns)
      .set({ status: "succeeded", finishedAt: sql`now()`, errorMessage: null })
      .where(and(eq(syncRuns.id, ref.runId), eq(syncRuns.userId, ref.userId), eq(syncRuns.status, "running"))),
  );
}

/** `running` → `failed` kèm lời lỗi tiếng Việt (cắt ngắn), đặt `finished_at`. */
export async function markSyncRunFailed(db: Database, ref: SyncRunRef, message: string): Promise<void> {
  const errorMessage = message.trim().slice(0, SYNC_ERROR_MESSAGE_MAX) || "Đồng bộ thất bại không rõ lý do.";
  await withUserContext(db, scope(ref), (tx) =>
    tx
      .update(syncRuns)
      .set({ status: "failed", finishedAt: sql`now()`, errorMessage })
      .where(and(eq(syncRuns.id, ref.runId), eq(syncRuns.userId, ref.userId), eq(syncRuns.status, "running"))),
  );
}
