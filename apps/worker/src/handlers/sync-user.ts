import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { SYNC_TIME_ZONE } from "../job-keys.js";
import { QUEUES, type SyncUserJob } from "../queues.js";
import { syncUser, type SyncUserResult } from "../sync/sync-user.js";
import { defineHandler } from "./define-handler.js";

/** Cửa sổ đồng bộ thường: hôm nay và hai ngày trước theo giờ Việt Nam, để dữ liệu về muộn được kéo lại. */
export const SYNC_WINDOW_DAYS = 3;

/** Ngày lịch `YYYY-MM-DD` theo giờ Việt Nam của một thời điểm. */
function localDate(at: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: SYNC_TIME_ZONE }).format(at);
}

/** Khoảng ngày `[from, to]` của cửa sổ đồng bộ thường tính tới `now`. */
export function syncWindow(now: Date): { from: string; to: string } {
  const to = localDate(now);
  const from = new Date(`${to}T00:00:00Z`);
  from.setUTCDate(from.getUTCDate() - (SYNC_WINDOW_DAYS - 1));
  return { from: from.toISOString().slice(0, 10), to };
}

/**
 * Đồng bộ một job: `syncUser` tự chuyển `sync_runs` qua `running` rồi `succeeded`/`failed` (dùng dòng
 * có sẵn khi job mang `runId` của POST /api/sync, tạo dòng mới khi job theo lịch). Lỗi nguồn đã được ghi
 * vào `sync_runs` nên không ném lại: thử lại mù sẽ không tôn trọng `Retry-After` và key hết hạn.
 */
export async function processSyncUserJob(db: Database, job: SyncUserJob, now = new Date()): Promise<SyncUserResult> {
  const result = await syncUser(db, undefined, {
    userId: job.userId,
    source: job.source,
    trigger: job.trigger === "manual" ? "manual" : (job.runTrigger ?? "schedule"),
    ...syncWindow(now),
    ...(job.runId ? { runId: job.runId } : {}),
  });
  if (result.status === "failed") {
    console.warn(`[worker] sync-user: run ${result.runId} thất bại (${result.errorCode ?? "lỗi hệ thống"})`);
  }
  return result;
}

/** Handler `sync-user`; `priority: true` để job thủ công (`MANUAL_SYNC_PRIORITY`) chạy trước job theo lịch. */
export const syncUserHandler = defineHandler<SyncUserJob>(QUEUES.syncUser, { priority: true }, ({ database }) =>
  async (jobs: Job<SyncUserJob>[]) => {
    for (const job of jobs) await processSyncUserJob(database.db, job.data);
  },
);
