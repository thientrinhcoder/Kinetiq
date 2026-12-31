// Một phần nạp thêm lịch sử cũ: vài khúc 7 ngày đi từ mới về cũ, mỗi khúc một lần `syncUser` (trigger `history`), rồi
// nhường tới đêm kế tiếp. Điểm dừng ghi sau từng khúc nên worker bị giết, tạm dừng hay lỗi đều đi tiếp đúng chỗ.
// Khúc không tự xếp `recompute-scores` (một ngày cũ đổi sẽ kéo theo mọi ngày sau nó); cuối phần tính lại một lần theo
// thứ tự ngày, từ ngày cũ nhất vừa nạp. Lượt tính lại xếp trong chính transaction kết thúc phần: worker chết lúc nào
// thì hoặc phần chưa kết thúc (job thử lại sẽ xếp), hoặc lượt tính lại đã có.
import {
  addDays,
  claimHistoryExtension,
  closeInterruptedBackfillRuns,
  hasWearDataBetween,
  loadedFromOf,
  markHistoryExtensionFailed,
  readHistoryExtension,
  recordHistoryExtensionChunk,
  scheduleHistoryExtension,
  withUserContext,
  type Database,
  type DataSource,
  type HistoryExtensionState,
  type UserTransaction,
} from "@kinetiq/db";
import { transactionExecutor } from "../boss.js";
import { sendHistoryExtend, type HistoryExtendJob, type JobSender } from "../queues.js";
import { enqueueHistoryRecompute } from "../scores/history-recompute.js";
import { nextNightStart, nightRunAt } from "../schedule/night-window.js";
import { syncUser, type SyncUserDeps } from "./sync-user.js";

/** Phần đầu chạy ngay sau khi bấm để người dùng thấy kết quả: 28 ngày, khoảng 9 phút. */
export const FIRST_PART_CHUNKS = 4;
/** Phần mỗi đêm: 91 ngày, khoảng 600 lời gọi, 30 phút ở nhịp 2 giây một lời gọi. */
export const NIGHT_PART_CHUNKS = 13;

/** Lỗi tạm liền nhau quá số này thì dừng, chờ người dùng bấm tiếp tục. */
export const MAX_TRANSIENT_FAILURES = 6;
const TRANSIENT_BASE_WAIT_SEC = 30 * 60;
const TRANSIENT_MAX_WAIT_SEC = 12 * 3600;

export const MESSAGE_WAITING_RATE_LIMIT = "Garmin đang giới hạn số lần gọi. Kinetiq sẽ tự nạp tiếp sau, bạn không cần làm gì.";
export const MESSAGE_WAITING_UPSTREAM = "Garmin đang bận hoặc không phản hồi. Kinetiq sẽ tự nạp tiếp sau, bạn không cần làm gì.";
export const MESSAGE_TOO_MANY_FAILURES =
  "Garmin từ chối hoặc không phản hồi nhiều lần liền nên Kinetiq dừng nạp. Dữ liệu đã nạp vẫn còn; bạn có thể bấm Nạp tiếp vào ngày khác.";

/** Thời gian chờ sau lỗi tạm thứ `failures + 1` liền nhau: ít nhất bằng `Retry-After`, tăng gấp đôi, trần 12 giờ. */
export function transientWaitSec(failures: number, retryAfterSec: number | undefined): number {
  return Math.max(retryAfterSec ?? 0, Math.min(TRANSIENT_MAX_WAIT_SEC, TRANSIENT_BASE_WAIT_SEC * 2 ** failures));
}

export type HistoryExtensionPartResult =
  /** Job của lượt đã bị dừng hoặc thay bằng lượt khác: không gọi nguồn. */
  | { status: "stale"; recomputeJobId: string | null }
  | {
      status: "done" | "scheduled" | "stopped" | "failed";
      state: HistoryExtensionState;
      chunks: number;
      /** Ngày cũ nhất có dữ liệu mới trong phần này; null khi không có gì cần tính lại. */
      recomputeFrom: string | null;
      /** Job `recompute-history` xếp cùng transaction kết thúc phần. */
      recomputeJobId: string | null;
    };

/** Job pg-boss đang chạy phần này: `retried` khi lần chạy trước của cùng job đã bị ngắt. */
export interface HistoryExtensionRun {
  jobId: string;
  retried: boolean;
  algoVersion: string;
}

export async function runHistoryExtensionPart(
  db: Database,
  boss: JobSender,
  job: HistoryExtendJob,
  run: HistoryExtensionRun,
  deps: SyncUserDeps & { clock?: () => Date } = {},
): Promise<HistoryExtensionPartResult> {
  const ref: { userId: string; source: DataSource } = { userId: job.userId, source: job.source };
  const claimRef = { ...ref, revision: job.revision };
  const clock = deps.clock ?? (() => new Date());
  const asUser = <T>(fn: (tx: UserTransaction) => Promise<T>) => withUserContext(db, { userId: job.userId, role: "member" }, fn);

  const recompute = (tx: UserTransaction, from: string) =>
    enqueueHistoryRecompute(tx, boss, { userId: job.userId, algoVersion: run.algoVersion, from, requestId: `extend:${run.jobId}` });

  const { claimed, interrupted, staleRecomputeJobId } = await asUser(async (tx) => {
    const before = await readHistoryExtension(tx, ref);
    const row = await claimHistoryExtension(tx, claimRef);
    // Hàng đợi chỉ cho một job chạy cùng lúc với mỗi người, nên khúc còn `running` lúc này là khúc bị bỏ dở.
    await closeInterruptedBackfillRuns(tx, ref, "history");
    // Bị ngắt sau khi người dùng đã tạm dừng hay huỷ: lượt không chạy tiếp, nhưng các khúc nó đã ghi chưa được tính lại.
    // `done` chỉ được đặt trong transaction đã xếp tính lại nên không cần xếp nữa.
    const unfinished = !row && run.retried && before && before.status !== "done" && before.daysLoaded > 0 ? before : null;
    return {
      claimed: row,
      interrupted: before?.status === "running",
      staleRecomputeJobId: unfinished
        ? await recompute(tx, loadedFromOf(addDays(unfinished.windowTo, 1), unfinished))
        : null,
    };
  });
  if (!claimed) return { status: "stale", recomputeJobId: staleRecomputeJobId };

  let state = claimed;
  let chunks = 0;
  // Lần chạy trước bị giết trước khi tính lại: các khúc nó đã ghi cũng phải được tính lại ở lần này.
  let recomputeFrom: string | null =
    interrupted && claimed.daysLoaded > 0 && claimed.nextChunkTo ? addDays(claimed.nextChunkTo, 1) : null;
  let recomputeJobId: string | null = null;
  /** Gọi trong mọi transaction kết thúc phần. */
  const endPart = async (tx: UserTransaction) => {
    if (recomputeFrom) recomputeJobId = await recompute(tx, recomputeFrom);
  };
  const result = (status: "done" | "scheduled" | "stopped" | "failed"): HistoryExtensionPartResult => ({
    status,
    state,
    chunks,
    recomputeFrom,
    recomputeJobId,
  });

  while (chunks < job.maxChunks && state.nextChunkTo) {
    const to = state.nextChunkTo;
    const start = addDays(to, -(state.chunkDays - 1));
    const from = start > state.windowFrom ? start : state.windowFrom;
    const synced = await syncUser(db, undefined, { ...ref, trigger: "history", from, to }, deps);

    if (synced.status === "failed") {
      const transient = synced.errorCode === "RATE_LIMITED" || synced.errorCode === "UPSTREAM_UNAVAILABLE";
      if (!transient || state.failures + 1 >= MAX_TRANSIENT_FAILURES) {
        const error = transient ? MESSAGE_TOO_MANY_FAILURES : synced.errorMessage;
        await asUser(async (tx) => {
          await markHistoryExtensionFailed(tx, { ...claimRef, error });
          await endPart(tx);
        });
        return result("failed");
      }
      const waitMs = transientWaitSec(state.failures, synced.retryAfterSec) * 1000;
      const message = synced.errorCode === "RATE_LIMITED" ? MESSAGE_WAITING_RATE_LIMIT : MESSAGE_WAITING_UPSTREAM;
      return (await schedule(nightRunAt(new Date(clock().getTime() + waitMs), job.userId), message))
        ? result("scheduled")
        : result("stopped");
    }

    const next = await asUser(async (tx) => {
      const hasData = await hasWearDataBetween(tx, { ...ref, from, to });
      const recorded = await recordHistoryExtensionChunk(tx, {
        ...ref,
        chunkFrom: from,
        chunkTo: to,
        hasData,
        runId: synced.runId,
      });
      if (hasData) recomputeFrom = from;
      if (!recorded || !canContinue(recorded)) await endPart(tx);
      return recorded;
    });
    chunks += 1;
    if (!next) return result("stopped");
    state = next;
    if (state.status === "done") return result("done");
    if (!canContinue(state)) return result("stopped");
  }

  return (await schedule(nextNightStart(clock(), job.userId))) ? result("scheduled") : result("stopped");

  /** Sai khi lượt đã xong, hoặc người dùng tạm dừng, huỷ hay bắt đầu lượt khác trong lúc khúc chạy. */
  function canContinue(current: HistoryExtensionState): boolean {
    return current.status === "running" && current.revision === job.revision;
  }

  /** Đổi sang `pending`, xếp job kế tiếp và lượt tính lại trong cùng transaction: có hẹn thì chắc chắn có job. */
  async function schedule(nextRunAt: Date, error?: string): Promise<boolean> {
    const next = await asUser(async (tx) => {
      const row = await scheduleHistoryExtension(tx, { ...claimRef, nextRunAt, ...(error ? { error } : {}) });
      if (row) {
        await sendHistoryExtend(
          boss,
          { ...ref, revision: job.revision, maxChunks: NIGHT_PART_CHUNKS },
          { cursor: row.nextChunkTo!, attempt: row.failures, startAfter: nextRunAt, db: transactionExecutor(tx) },
        );
      }
      await endPart(tx);
      return row;
    });
    if (next) state = next;
    return next !== null;
  }
}
