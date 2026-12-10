// Nạp lịch sử lần đầu: 28 ngày gần nhất chia khúc 7 ngày, kéo từ khúc cũ nhất, mỗi khúc một lần
// `syncUser` (trigger `backfill`, một transaction cho bản thô, bốn bảng và `sync_runs`). Sau mỗi khúc
// thành công ghi điểm dừng (`history_backfills.next_chunk_from`); bị ngắt (lỗi nguồn, tiến trình bị
// giết) thì lần chạy sau bắt đầu từ khúc chưa xong với đúng ranh giới khúc cũ, nên không trùng dòng.
// Khúc đã ghi dữ liệu nhưng chưa kịp ghi điểm dừng sẽ được kéo lại: upsert theo khoá nên vẫn không trùng.
import {
  chunkAt,
  closeInterruptedBackfillRuns,
  ensureHistoryBackfill,
  markHistoryBackfillFailed,
  markHistoryBackfillRunning,
  readHistoryBackfill,
  recordHistoryBackfillChunk,
  vietnamToday,
  withUserContext,
  type Database,
  type DataSource,
  type HistoryBackfillState,
  type UserContext,
  type UserTransaction,
} from "@kinetiq/db";
import type { SourceErrorCode } from "@kinetiq/sources";
import { assertDateRange } from "./date-range.js";
import { syncUser, type SyncJobQueue, type SyncUserCounts, type SyncUserDeps } from "./sync-user.js";

export interface HistoryBackfillInput {
  userId: string;
  source: DataSource;
  /** Ngày cuối cửa sổ khi tạo tiến độ lần đầu; mặc định hôm nay giờ Việt Nam. */
  endDate?: string;
}

export interface HistoryBackfillChunkResult {
  from: string;
  to: string;
  runId: string;
  counts: SyncUserCounts;
  /** Tiến độ sau khúc này. */
  daysLoaded: number;
  daysTotal: number;
}

export interface HistoryBackfillHooks {
  /** Gọi trước khi kéo mỗi khúc (lệnh dev in tiến độ). */
  onChunkStart?: (chunk: { from: string; to: string }, state: HistoryBackfillState) => void;
  onChunkDone?: (chunk: HistoryBackfillChunkResult) => void;
}

export type HistoryBackfillResult =
  | {
      status: "done";
      /** Khúc đã kéo trong lần chạy này (rỗng khi đã xong từ trước). */
      chunks: HistoryBackfillChunkResult[];
      state: HistoryBackfillState;
    }
  | {
      status: "failed";
      chunks: HistoryBackfillChunkResult[];
      state: HistoryBackfillState;
      failedChunk: { from: string; to: string; runId: string };
      errorMessage: string;
      errorCode?: SourceErrorCode;
      retryAfterSec?: number;
      cause: unknown;
    };

const WORKER_ROLE = "member" as const;

/**
 * Chạy (hoặc tiếp tục) nạp lịch sử của một người. Không ném khi nguồn lỗi: đánh dấu `failed`, giữ
 * điểm dừng và trả `status: "failed"` để handler hàng đợi ném lỗi cho pg-boss thử lại. Chỉ ném khi
 * đầu vào sai hoặc không ghi được tiến độ.
 */
export async function runHistoryBackfill(
  db: Database,
  queue: SyncJobQueue | undefined,
  input: HistoryBackfillInput,
  deps: SyncUserDeps = {},
  hooks: HistoryBackfillHooks = {},
): Promise<HistoryBackfillResult> {
  const endDate = input.endDate ?? vietnamToday();
  assertDateRange({ from: endDate, to: endDate });
  const context: UserContext = { userId: input.userId, role: WORKER_ROLE };
  const ref = { userId: input.userId, source: input.source };
  const asUser = <T>(fn: (tx: UserTransaction) => Promise<T>) => withUserContext(db, context, fn);

  let state = await asUser((tx) => ensureHistoryBackfill(tx, { ...ref, endDate }));
  const chunks: HistoryBackfillChunkResult[] = [];
  if (state.status === "done") return { status: "done", chunks, state };
  await asUser(async (tx) => {
    // Khúc bị bỏ dở khi tiến trình bị giết vẫn `running`: đóng lại trước khi kéo lại khúc đó.
    await closeInterruptedBackfillRuns(tx, ref);
    await markHistoryBackfillRunning(tx, ref);
  });

  while (state.nextChunkFrom) {
    const chunk = chunkAt(state.nextChunkFrom, state.chunkDays, state.windowTo);
    hooks.onChunkStart?.(chunk, state);
    const result = await syncUser(
      db,
      queue,
      { ...ref, trigger: "backfill", from: chunk.from, to: chunk.to },
      deps,
    );
    if (result.status === "failed") {
      await asUser((tx) => markHistoryBackfillFailed(tx, { ...ref, error: result.errorMessage, runId: result.runId }));
      const failedState = await asUser((tx) => readHistoryBackfill(tx, ref));
      return {
        status: "failed",
        chunks,
        state: failedState ?? state,
        failedChunk: { ...chunk, runId: result.runId },
        errorMessage: result.errorMessage,
        ...(result.errorCode ? { errorCode: result.errorCode } : {}),
        ...(result.retryAfterSec !== undefined ? { retryAfterSec: result.retryAfterSec } : {}),
        cause: result.cause,
      };
    }
    const next = await asUser((tx) =>
      recordHistoryBackfillChunk(tx, { ...ref, chunkFrom: chunk.from, chunkTo: chunk.to, runId: result.runId }),
    );
    if (!next) {
      // Điểm dừng đã do lần chạy khác ghi: đọc lại tiến độ và đi tiếp từ đó.
      const reread = await asUser((tx) => readHistoryBackfill(tx, ref));
      if (!reread) throw new Error("history_backfills biến mất giữa lúc nạp lịch sử");
      state = reread;
      continue;
    }
    state = next;
    const done: HistoryBackfillChunkResult = {
      ...chunk,
      runId: result.runId,
      counts: result.counts,
      daysLoaded: state.daysLoaded,
      daysTotal: state.daysTotal,
    };
    chunks.push(done);
    hooks.onChunkDone?.(done);
  }
  return { status: "done", chunks, state };
}
