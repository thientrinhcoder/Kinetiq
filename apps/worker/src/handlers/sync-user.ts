import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { QUEUES, type SyncUserJob } from "../queues.js";
import { markSyncRunFailed, markSyncRunRunning, markSyncRunSucceeded, type SyncRunRef } from "../sync-runs.js";
import { defineHandler, notImplemented } from "./define-handler.js";

/**
 * ĐIỂM NỐI KHI GỘP: phần đồng bộ thật (`syncUser` của #44: đọc key, gọi Garmin, lưu bản thô, chuẩn hoá)
 * do luồng khác viết. Phiên điều phối thay thân hàm này bằng lời gọi `syncUser` khi gộp nhánh. Hiện
 * chưa gọi Garmin: chỉ để chứng minh luồng POST /api/sync → job → `sync_runs` chạy hết vòng.
 */
async function runSync(_db: Database, _job: SyncUserJob): Promise<void> {
  // Chưa đồng bộ gì (xem chú thích ở trên).
}

/** Lời lỗi lưu vào `sync_runs.error_message` khi đồng bộ ném lỗi. */
export function syncErrorMessage(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return `Đồng bộ thất bại: ${detail}`;
}

/**
 * Xử lý một job có `runId` (job thủ công từ POST /api/sync): `running` → đồng bộ → `succeeded`, hoặc
 * `failed` kèm lời lỗi rồi ném lại để pg-boss thử lại theo cấu hình hàng đợi. Dòng không còn (API đã xoá
 * vì gửi job lỗi) hoặc đã `succeeded` thì bỏ qua.
 */
export async function processSyncRun(db: Database, job: SyncUserJob & { runId: string }): Promise<void> {
  const ref: SyncRunRef = { userId: job.userId, runId: job.runId };
  if (!(await markSyncRunRunning(db, ref))) {
    console.warn(`[worker] sync-user: bỏ qua run ${job.runId}, không có dòng sync_runs đang chờ`);
    return;
  }
  try {
    await runSync(db, job);
  } catch (error) {
    await markSyncRunFailed(db, ref, syncErrorMessage(error));
    throw error;
  }
  await markSyncRunSucceeded(db, ref);
}

const scheduledNotImplemented = notImplemented(QUEUES.syncUser, "#44");

/**
 * Handler `sync-user`: đồng bộ một người với một nguồn. `priority: true` để job thủ công
 * (`MANUAL_SYNC_PRIORITY`) chạy trước job theo lịch. Job không có `runId` (theo lịch, #44) vẫn ném
 * "chưa có handler" để thành `failed` rõ lý do cho tới khi #44 gộp vào.
 */
export const syncUserHandler = defineHandler<SyncUserJob>(QUEUES.syncUser, { priority: true }, ({ database }) =>
  async (jobs: Job<SyncUserJob>[]) => {
    for (const job of jobs) {
      const { runId } = job.data;
      if (runId) await processSyncRun(database.db, { ...job.data, runId });
      else await scheduledNotImplemented([job]);
    }
  },
);
