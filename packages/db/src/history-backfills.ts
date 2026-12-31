// Tiến độ nạp lịch sử lần đầu trong `history_backfills`: tạo, đọc, đánh dấu chạy, ghi điểm dừng sau
// mỗi khúc, kết thúc hoặc lỗi. Gọi bên trong `withUserContext` của chính người sở hữu (RLS).
import { and, eq, sql } from "drizzle-orm";
import {
  historyBackfills,
  historyBackfillStatuses,
  syncRuns,
  type DataSource,
  type HistoryBackfillStatusValue,
} from "./schema/health.js";
import type { UserTransaction } from "./with-user-context.js";

export interface HistoryBackfillRef {
  userId: string;
  source: DataSource;
}

/** Số ngày nạp lịch sử lần đầu và độ dài một khúc (một lần gọi nguồn, một transaction). */
export const HISTORY_BACKFILL_DAYS = 28;
export const HISTORY_BACKFILL_CHUNK_DAYS = 7;

export interface HistoryBackfillState {
  status: HistoryBackfillStatusValue;
  windowFrom: string;
  windowTo: string;
  daysTotal: number;
  daysLoaded: number;
  chunkDays: number;
  /** Ngày đầu của khúc chưa xong; null khi đã nạp đủ. */
  nextChunkFrom: string | null;
  attempts: number;
  lastError: string | null;
  lastRunId: string | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Cộng `days` ngày vào ngày lịch `YYYY-MM-DD`. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Ngày lịch hiện tại theo giờ Việt Nam (UTC+7, không có giờ mùa hè). */
export function vietnamToday(now: Date = new Date()): string {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Khúc `[from, to]` bắt đầu ở `from`, dài tối đa `chunkDays`, không vượt `windowTo`. */
export function chunkAt(from: string, chunkDays: number, windowTo: string): { from: string; to: string } {
  const end = addDays(from, chunkDays - 1);
  return { from, to: end < windowTo ? end : windowTo };
}

function ownRow(ref: HistoryBackfillRef) {
  return and(eq(historyBackfills.userId, ref.userId), eq(historyBackfills.source, ref.source));
}

function asStatus(value: string): HistoryBackfillStatusValue {
  if (!historyBackfillStatuses.includes(value as HistoryBackfillStatusValue)) {
    throw new Error(`history_backfills có status không hợp lệ "${value}"`);
  }
  return value as HistoryBackfillStatusValue;
}

const STATE_COLUMNS = {
  status: historyBackfills.status,
  windowFrom: historyBackfills.windowFrom,
  windowTo: historyBackfills.windowTo,
  daysTotal: historyBackfills.daysTotal,
  daysLoaded: historyBackfills.daysLoaded,
  chunkDays: historyBackfills.chunkDays,
  nextChunkFrom: historyBackfills.nextChunkFrom,
  attempts: historyBackfills.attempts,
  lastError: historyBackfills.lastError,
  lastRunId: historyBackfills.lastRunId,
  startedAt: historyBackfills.startedAt,
  finishedAt: historyBackfills.finishedAt,
};

/**
 * Tiến độ nạp lịch sử của `(userId, source)`; null khi chưa có. Luôn lọc theo `userId` của tham số:
 * Admin đọc được mọi dòng qua RLS nhưng chỉ nhận tiến độ của chính mình ở đây.
 */
export async function readHistoryBackfill(
  tx: UserTransaction,
  ref: HistoryBackfillRef,
): Promise<HistoryBackfillState | null> {
  const [row] = await tx.select(STATE_COLUMNS).from(historyBackfills).where(ownRow(ref)).limit(1);
  return row ? { ...row, status: asStatus(row.status) } : null;
}

export interface EnsureHistoryBackfillInput extends HistoryBackfillRef {
  /** Ngày cuối của cửa sổ (giờ Việt Nam), thường là hôm nay. Chỉ dùng khi tạo dòng mới. */
  endDate: string;
  days?: number;
  chunkDays?: number;
}

/**
 * Tạo dòng `pending` với cửa sổ `[endDate − days + 1, endDate]` nếu chưa có, rồi trả tiến độ hiện
 * tại. Dòng đã có (kể cả `done`) giữ nguyên cửa sổ và điểm dừng: chạy lại hay tiếp tục sau khi bị ngắt
 * luôn chia đúng các khúc cũ, nên khoá `raw_payloads (endpoint, window_start)` không đổi.
 */
export async function ensureHistoryBackfill(
  tx: UserTransaction,
  input: EnsureHistoryBackfillInput,
): Promise<HistoryBackfillState> {
  const days = input.days ?? HISTORY_BACKFILL_DAYS;
  const chunkDays = input.chunkDays ?? HISTORY_BACKFILL_CHUNK_DAYS;
  if (!Number.isInteger(days) || days < 1) throw new RangeError("Số ngày nạp lịch sử phải là số nguyên ≥ 1.");
  if (!Number.isInteger(chunkDays) || chunkDays < 1 || chunkDays > 30) {
    throw new RangeError("Độ dài khúc phải là số nguyên từ 1 tới 30 ngày.");
  }
  const windowFrom = addDays(input.endDate, -(days - 1));
  await tx
    .insert(historyBackfills)
    .values({
      userId: input.userId,
      source: input.source,
      status: "pending",
      windowFrom,
      windowTo: input.endDate,
      daysTotal: days,
      daysLoaded: 0,
      chunkDays,
      nextChunkFrom: windowFrom,
    })
    .onConflictDoNothing({ target: [historyBackfills.userId, historyBackfills.source] });
  const state = await readHistoryBackfill(tx, input);
  if (!state) throw new Error("Không đọc lại được history_backfills vừa tạo");
  return state;
}

/** Bắt đầu một lần chạy: `running`, tăng `attempts`, xoá lỗi cũ. Dòng `done` không đổi; trả false. */
export async function markHistoryBackfillRunning(tx: UserTransaction, ref: HistoryBackfillRef): Promise<boolean> {
  const rows = await tx
    .update(historyBackfills)
    .set({
      status: "running",
      attempts: sql`${historyBackfills.attempts} + 1`,
      lastError: null,
      startedAt: sql`coalesce(${historyBackfills.startedAt}, now())`,
      finishedAt: null,
      updatedAt: sql`now()`,
    })
    .where(and(ownRow(ref), sql`${historyBackfills.status} <> 'done'`))
    .returning({ id: historyBackfills.id });
  return rows.length > 0;
}

export interface RecordChunkInput extends HistoryBackfillRef {
  /** Ngày đầu của khúc vừa xong; phải bằng `next_chunk_from` hiện tại (chống ghi điểm dừng hai lần). */
  chunkFrom: string;
  chunkTo: string;
  runId: string;
}

/**
 * Ghi điểm dừng sau một khúc thành công: cộng số ngày của khúc vào `days_loaded`, dời `next_chunk_from`
 * sang ngày sau `chunkTo` (null và `done` khi qua hết cửa sổ). Trả tiến độ mới, hoặc null khi điểm dừng
 * đã khác `chunkFrom` (khúc này đã được ghi bởi lần chạy khác).
 */
export async function recordHistoryBackfillChunk(
  tx: UserTransaction,
  input: RecordChunkInput,
): Promise<HistoryBackfillState | null> {
  const chunkLength = (Date.parse(`${input.chunkTo}T00:00:00Z`) - Date.parse(`${input.chunkFrom}T00:00:00Z`)) / DAY_MS + 1;
  const next = addDays(input.chunkTo, 1);
  const finished = sql`${next}::date > ${historyBackfills.windowTo}`;
  const [row] = await tx
    .update(historyBackfills)
    .set({
      daysLoaded: sql`${historyBackfills.daysLoaded} + ${chunkLength}`,
      nextChunkFrom: sql`case when ${finished} then null else ${next}::date end`,
      status: sql`case when ${finished} then 'done' else ${historyBackfills.status} end`,
      finishedAt: sql`case when ${finished} then now() else ${historyBackfills.finishedAt} end`,
      lastRunId: input.runId,
      updatedAt: sql`now()`,
    })
    .where(and(ownRow(input), eq(historyBackfills.nextChunkFrom, input.chunkFrom)))
    .returning(STATE_COLUMNS);
  return row ? { ...row, status: asStatus(row.status) } : null;
}

/** Lần chạy dừng vì lỗi: `failed` kèm lời tiếng Việt; điểm dừng giữ nguyên để lần sau tiếp tục. */
export async function markHistoryBackfillFailed(
  tx: UserTransaction,
  input: HistoryBackfillRef & { error: string; runId?: string },
): Promise<void> {
  await tx
    .update(historyBackfills)
    .set({
      status: "failed",
      lastError: input.error,
      ...(input.runId ? { lastRunId: input.runId } : {}),
      finishedAt: sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(and(ownRow(input), sql`${historyBackfills.status} <> 'done'`));
}

/** Lời ghi vào `sync_runs` của khúc nạp lịch sử bị ngắt khi tiến trình chết giữa chừng. */
export const MESSAGE_BACKFILL_INTERRUPTED =
  "Khúc nạp lịch sử bị ngắt giữa chừng (tiến trình đồng bộ dừng đột ngột). Kinetiq đã chạy lại khúc này.";

/**
 * Đóng các `sync_runs` trigger `backfill` còn `running` của người này (tiến trình chết trước khi
 * đóng), chuyển `failed` kèm lời tiếng Việt. Chỉ gọi lúc bắt đầu một lần nạp lịch sử: mỗi người chỉ có
 * một job nạp lịch sử (id cố định), nên khúc `running` lúc này chắc chắn là khúc bị bỏ dở. Trả số dòng.
 * `trigger` là `history` với nạp thêm lịch sử cũ (hàng đợi chỉ cho một job chạy cùng lúc với mỗi người).
 */
export async function closeInterruptedBackfillRuns(
  tx: UserTransaction,
  ref: HistoryBackfillRef,
  trigger: "backfill" | "history" = "backfill",
): Promise<number> {
  const rows = await tx
    .update(syncRuns)
    .set({ status: "failed", finishedAt: sql`now()`, errorMessage: MESSAGE_BACKFILL_INTERRUPTED, updatedAt: sql`now()` })
    .where(
      and(
        eq(syncRuns.userId, ref.userId),
        eq(syncRuns.source, ref.source),
        eq(syncRuns.trigger, trigger),
        eq(syncRuns.status, "running"),
      ),
    )
    .returning({ id: syncRuns.id });
  return rows.length;
}
