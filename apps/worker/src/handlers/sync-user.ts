import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { QUEUES, sendSyncUserRetry, type SyncUserJob } from "../queues.js";
import { MESSAGE_RETRY_NOT_QUEUED, planRateLimitRetry } from "../sync/rate-limit-backoff.js";
import { failStaleRuns } from "../sync/run-status.js";
import { readFetchedRanges, readLastSyncedDay, syncChunks, syncWindow, type SyncWindow } from "../sync/sync-window.js";
import { syncUser, type RateLimitedOutcome, type SyncJobQueue, type SyncUserInput, type SyncUserResult } from "../sync/sync-user.js";
import { defineHandler } from "./define-handler.js";
import { queueMorningAdvice } from "./generate-advice.js";

/** Hàng đợi tối thiểu để xếp lại job sau 429 (khớp `PgBoss#sendAfter`). */
export type SyncRetryQueue = Parameters<typeof sendSyncUserRetry>[0];

/** Hàng đợi handler cần: xếp lại sau 429 và xếp `recompute-scores` khi dữ liệu đổi. */
export type SyncUserJobQueue = SyncRetryQueue & SyncJobQueue;

export interface ProcessSyncUserOptions {
  /** Id job pg-boss đang chạy; là gốc của khoá chống trùng cho chuỗi thử lại sau 429. */
  jobId: string;
  queue: SyncUserJobQueue;
  now?: Date;
}

/**
 * Đồng bộ một job: `syncUser` tự chuyển `sync_runs` qua `running` rồi `succeeded`/`failed` (dùng dòng
 * có sẵn khi job mang `runId` của POST /api/sync hoặc của lần trước bị 429, tạo dòng mới khi job theo
 * lịch). Lỗi nguồn đã được ghi vào `sync_runs` nên không ném lại: thử lại mù của pg-boss không tôn trọng
 * `Retry-After` và key hết hạn. Riêng 429: xếp lại job của chính người này sau `Retry-After` (xem
 * `scheduleRateLimitRetry`); job người khác không bị chặn vì job hiện tại kết thúc ngay, không ngủ chờ.
 * Cửa sổ thường là 3 ngày; lần thành công gần nhất cách từ hai ngày trở lên thì rộng ra để lấp lỗ (xem `syncWindow`).
 * Cửa sổ quá 7 ngày kéo theo khúc, mới trước, mỗi khúc commit riêng (xem `syncChunks`): 429 hay worker chết giữa chừng
 * thì lần sau chỉ kéo các khúc còn thiếu.
 * Ngày có dữ liệu đổi được `syncUser` xếp `recompute-scores` qua `queue`.
 */
export async function processSyncUserJob(
  db: Database,
  job: SyncUserJob,
  { jobId, queue, now = new Date() }: ProcessSyncUserOptions,
): Promise<SyncUserResult> {
  const owner = { userId: job.userId, source: job.source };
  try {
    const closed = await failStaleRuns(db, owner, job.runId);
    if (closed > 0) console.warn(`[worker] sync-user: đã đóng ${closed} lần chạy bị gián đoạn của người ${job.userId}`);
  } catch (err) {
    // Dọn dòng kẹt chỉ là phụ: lỗi ở đây không được chặn lần đồng bộ chính.
    console.error(`[worker] sync-user: không dọn được lần chạy bị gián đoạn: ${errorText(err)}`);
  }

  const lastSyncedDay = await readLastSyncedDay(db, owner);
  const window = syncWindow(now, lastSyncedDay);
  let chunks = syncChunks(window);
  if (chunks.length > 1 && lastSyncedDay) chunks = syncChunks(window, await readFetchedRanges(db, owner, lastSyncedDay));
  const result = await syncInChunks(chunks, job.runId, (chunk, runId) =>
    syncUser(
      db,
      queue,
      {
        ...owner,
        trigger: job.trigger === "manual" ? "manual" : (job.runTrigger ?? "schedule"),
        ...chunk,
        ...(runId ? { runId } : {}),
      },
      { onRateLimited: (info) => scheduleRateLimitRetry(job, jobId, queue, info) },
    ),
  );
  if (result.status === "failed" && !result.retryQueued) {
    console.warn(`[worker] sync-user: run ${result.runId} thất bại (${result.errorCode ?? result.errorMessage})`);
  }
  return result;
}

/**
 * Chạy lần lượt các khúc trên cùng một dòng `sync_runs`, dừng ở khúc lỗi đầu tiên. Một khúc thì gọi y như đồng bộ thường.
 * `recomputeJobId` trả về là job tính lại xếp sau cùng, để lời khuyên buổi sáng chờ đúng job đó.
 */
export async function syncInChunks(
  chunks: readonly SyncWindow[],
  runId: string | undefined,
  sync: (chunk: SyncWindow & { chunk?: SyncUserInput["chunk"] }, runId: string | undefined) => Promise<SyncUserResult>,
): Promise<SyncUserResult> {
  const [first, ...rest] = chunks;
  if (!first) throw new Error("Đồng bộ cần ít nhất một khúc");
  if (rest.length === 0) return sync(first, runId);
  const through = first.to;
  let result = await sync({ ...first, chunk: { last: false, through } }, runId);
  let recomputeJobId = result.recomputeJobId ?? null;
  for (const [index, next] of rest.entries()) {
    if (result.status === "failed") break;
    result = await sync({ ...next, chunk: { last: index === rest.length - 1, through } }, result.runId);
    recomputeJobId = result.recomputeJobId ?? recomputeJobId;
  }
  return { ...result, recomputeJobId };
}

/**
 * Sau 429: còn lượt và `Retry-After` không quá trần thì gửi job mới (giữ `runId`, trigger, mốc) chạy sau
 * đúng số giây chờ và để dòng `sync_runs` ở `queued`; hết lượt hoặc chờ quá lâu thì `failed` với lời
 * tiếng Việt cuối cùng. Không ném: gửi job lỗi thì cũng kết thúc dòng ở `failed`.
 */
async function scheduleRateLimitRetry(
  job: SyncUserJob,
  jobId: string,
  queue: SyncUserJobQueue,
  info: { runId: string; retryAfterSec?: number },
): Promise<RateLimitedOutcome> {
  const decision = planRateLimitRetry(job.rateLimit?.attempt ?? 0, info.retryAfterSec);
  if (decision.kind === "give-up") {
    console.warn(`[worker] sync-user: run ${info.runId} bị giới hạn 429, dừng thử lại`);
    return { status: "failed", message: decision.message };
  }

  const rateLimit = { rootJobId: job.rateLimit?.rootJobId ?? jobId, attempt: decision.attempt };
  try {
    const sent = await sendSyncUserRetry(queue, { ...job, runId: info.runId, rateLimit }, decision.delaySec);
    console.warn(
      `[worker] sync-user: run ${info.runId} bị giới hạn 429, thử lại lần ${decision.attempt} sau ${decision.delaySec} giây` +
        (sent ? ` (job ${sent})` : " (job thử lại đã có)"),
    );
    return { status: "queued", message: decision.message };
  } catch (err) {
    console.error(`[worker] sync-user: không xếp được lần thử lại cho run ${info.runId}: ${errorText(err)}`);
    return { status: "failed", message: MESSAGE_RETRY_NOT_QUEUED };
  }
}

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Handler `sync-user`; `priority: true` để job thủ công (`MANUAL_SYNC_PRIORITY`) chạy trước job theo lịch. Lượt trước
 * tin sáng xếp thêm job lời khuyên buổi sáng, chờ job tính điểm của cùng lượt.
 */
export const syncUserHandler = defineHandler<SyncUserJob>(QUEUES.syncUser, { priority: true }, ({ boss, database }) =>
  async (jobs: Job<SyncUserJob>[]) => {
    for (const job of jobs) {
      const result = await processSyncUserJob(database.db, job.data, { jobId: job.id, queue: boss });
      await queueMorningAdvice(database.db, boss, job.data, result);
    }
  },
);
