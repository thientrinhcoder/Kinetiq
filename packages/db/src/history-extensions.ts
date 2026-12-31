// Nạp thêm lịch sử cũ do người dùng bấm (`history_extensions`): bắt đầu, tạm dừng, tiếp tục, huỷ, ghi điểm dừng sau
// mỗi khúc. Kéo từ ngày mới nhất về cũ nhất. Gọi bên trong `withUserContext` của chính người sở hữu (RLS).
import { and, eq, gte, inArray, isNotNull, lte, or, sql, gt } from "drizzle-orm";
import { addDays, readHistoryBackfill, type HistoryBackfillRef } from "./history-backfills.js";
import {
  activities,
  dailyMetrics,
  historyExtensions,
  historyExtensionStatuses,
  sleeps,
  type HistoryExtensionStatusValue,
} from "./schema/health.js";
import type { UserTransaction } from "./with-user-context.js";

/** Số ngày một khúc, bằng khúc của lần nạp đầu. */
export const HISTORY_EXTENSION_CHUNK_DAYS = 7;

/**
 * Bốn tuần liền không có dữ liệu thì coi như nguồn hết dữ liệu cũ hơn và dừng, để không gọi Garmin cho những năm trước
 * khi có đồng hồ. Người dùng nghỉ đeo lâu hơn vẫn bấm tìm tiếp được từ điểm dừng.
 */
export const HISTORY_EXHAUSTED_AFTER_DAYS = 28;

const ACTIVE_STATUSES: readonly HistoryExtensionStatusValue[] = ["pending", "running"];

export interface HistoryExtensionState {
  status: HistoryExtensionStatusValue;
  windowFrom: string;
  windowTo: string;
  daysTotal: number;
  daysLoaded: number;
  chunkDays: number;
  /** Ngày cuối của khúc chưa xong; null khi đã tới `windowFrom`. */
  nextChunkTo: string | null;
  emptyDays: number;
  sourceExhausted: boolean;
  revision: number;
  failures: number;
  lastError: string | null;
  nextRunAt: Date | null;
  startedAt: Date | null;
  finishedAt: Date | null;
}

const STATE_COLUMNS = {
  status: historyExtensions.status,
  windowFrom: historyExtensions.windowFrom,
  windowTo: historyExtensions.windowTo,
  daysTotal: historyExtensions.daysTotal,
  daysLoaded: historyExtensions.daysLoaded,
  chunkDays: historyExtensions.chunkDays,
  nextChunkTo: historyExtensions.nextChunkTo,
  emptyDays: historyExtensions.emptyDays,
  sourceExhausted: historyExtensions.sourceExhausted,
  revision: historyExtensions.revision,
  failures: historyExtensions.failures,
  lastError: historyExtensions.lastError,
  nextRunAt: historyExtensions.nextRunAt,
  startedAt: historyExtensions.startedAt,
  finishedAt: historyExtensions.finishedAt,
};

type StateRow = Omit<HistoryExtensionState, "status"> & { status: string };

function toState(row: StateRow): HistoryExtensionState {
  if (!historyExtensionStatuses.includes(row.status as HistoryExtensionStatusValue)) {
    throw new Error(`history_extensions có status không hợp lệ "${row.status}"`);
  }
  return { ...row, status: row.status as HistoryExtensionStatusValue };
}

function ownRow(ref: HistoryBackfillRef) {
  return and(eq(historyExtensions.userId, ref.userId), eq(historyExtensions.source, ref.source));
}

export const isHistoryExtensionActive = (state: HistoryExtensionState | null): boolean =>
  state !== null && ACTIVE_STATUSES.includes(state.status);

/** Tiến độ nạp thêm của chính `userId`; null khi chưa bấm lần nào. `lock` giữ dòng tới hết transaction. */
export async function readHistoryExtension(
  tx: UserTransaction,
  ref: HistoryBackfillRef,
  options: { lock?: boolean } = {},
): Promise<HistoryExtensionState | null> {
  const query = tx.select(STATE_COLUMNS).from(historyExtensions).where(ownRow(ref)).limit(1);
  const [row] = options.lock ? await query.for("update") : await query;
  return row ? toState(row) : null;
}

/** Ngày cũ nhất đã nạp: điểm dừng của lần nạp thêm, chưa có thì đầu cửa sổ lần đầu; null khi lần đầu chưa xong. */
export async function readHistoryLoadedFrom(tx: UserTransaction, ref: HistoryBackfillRef): Promise<string | null> {
  const initial = await readHistoryBackfill(tx, ref);
  if (initial?.status !== "done") return null;
  return loadedFromOf(initial.windowFrom, await readHistoryExtension(tx, ref));
}

export function loadedFromOf(initialFrom: string, extension: HistoryExtensionState | null): string {
  if (!extension) return initialFrom;
  return extension.nextChunkTo ? addDays(extension.nextChunkTo, 1) : extension.windowFrom;
}

/**
 * Bắt đầu, hoặc đào sâu thêm, tới `windowFrom`. Phần đã nạp giữ nguyên: lần sau đi tiếp từ điểm dừng. `initialFrom` là
 * đầu cửa sổ lần đầu; cửa sổ nạp thêm luôn kết thúc ở ngày trước nó. Người gọi kiểm trước là không có lượt đang chạy
 * và `windowFrom` cũ hơn phần đã nạp.
 */
export async function startHistoryExtension(
  tx: UserTransaction,
  input: HistoryBackfillRef & { initialFrom: string; windowFrom: string; nextRunAt: Date },
): Promise<HistoryExtensionState> {
  const previous = await readHistoryExtension(tx, input, { lock: true });
  const windowTo = previous?.windowTo ?? addDays(input.initialFrom, -1);
  const nextChunkTo = addDays(loadedFromOf(input.initialFrom, previous), -1);
  if (nextChunkTo < input.windowFrom) throw new RangeError("Khoảng yêu cầu đã được nạp.");
  const values = {
    status: "pending" as const,
    windowFrom: input.windowFrom,
    windowTo,
    daysTotal: daysBetween(input.windowFrom, windowTo) + 1,
    daysLoaded: daysBetween(nextChunkTo, windowTo),
    chunkDays: HISTORY_EXTENSION_CHUNK_DAYS,
    nextChunkTo,
    emptyDays: 0,
    sourceExhausted: false,
    failures: 0,
    lastError: null,
    nextRunAt: input.nextRunAt,
    startedAt: null,
    finishedAt: null,
  };
  const [row] = await tx
    .insert(historyExtensions)
    .values({ userId: input.userId, source: input.source, ...values })
    .onConflictDoUpdate({
      target: [historyExtensions.userId, historyExtensions.source],
      set: { ...values, revision: sql`${historyExtensions.revision} + 1`, updatedAt: sql`now()` },
    })
    .returning(STATE_COLUMNS);
  return toState(row!);
}

const DAY_MS = 24 * 60 * 60 * 1000;
const daysBetween = (from: string, to: string): number =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS;

/** Người dùng đổi trạng thái. Trả tiến độ mới, hoặc null khi trạng thái hiện tại không cho phép. */
async function changeStatus(
  tx: UserTransaction,
  ref: HistoryBackfillRef,
  from: readonly HistoryExtensionStatusValue[],
  set: Partial<typeof historyExtensions.$inferInsert>,
): Promise<HistoryExtensionState | null> {
  const [row] = await tx
    .update(historyExtensions)
    .set({ ...set, revision: sql`${historyExtensions.revision} + 1`, updatedAt: sql`now()` })
    .where(and(ownRow(ref), inArray(historyExtensions.status, [...from])))
    .returning(STATE_COLUMNS);
  return row ? toState(row) : null;
}

/** Tạm dừng: khúc đang kéo dở vẫn được ghi xong, không có khúc mới. */
export function pauseHistoryExtension(tx: UserTransaction, ref: HistoryBackfillRef): Promise<HistoryExtensionState | null> {
  return changeStatus(tx, ref, ACTIVE_STATUSES, { status: "paused", nextRunAt: null });
}

/**
 * Tiếp tục sau khi tạm dừng hoặc sau lỗi, từ điểm dừng. Không còn khúc nào để nạp thì chuyển thẳng sang `done`: người gọi
 * chỉ xếp job khi kết quả là `pending`.
 */
export async function resumeHistoryExtension(
  tx: UserTransaction,
  ref: HistoryBackfillRef,
  nextRunAt: Date,
): Promise<HistoryExtensionState | null> {
  const current = await readHistoryExtension(tx, ref, { lock: true });
  if (current && current.nextChunkTo === null) {
    return changeStatus(tx, ref, ["paused", "failed"], { status: "done", nextRunAt: null, lastError: null, finishedAt: new Date() });
  }
  return changeStatus(tx, ref, ["paused", "failed"], {
    status: "pending",
    nextRunAt,
    failures: 0,
    lastError: null,
    finishedAt: null,
  });
}

/** Huỷ phần chưa nạp; dữ liệu đã nạp giữ nguyên. */
export function cancelHistoryExtension(tx: UserTransaction, ref: HistoryBackfillRef): Promise<HistoryExtensionState | null> {
  return changeStatus(tx, ref, ["pending", "running", "paused", "failed"], {
    status: "cancelled",
    nextRunAt: null,
    lastError: null,
    finishedAt: new Date(),
  });
}

/** Worker nhận lượt: chỉ khi `revision` của job còn hiện hành và chưa bị dừng. Null nghĩa là job cũ, bỏ qua. */
export async function claimHistoryExtension(
  tx: UserTransaction,
  ref: HistoryBackfillRef & { revision: number },
): Promise<HistoryExtensionState | null> {
  const [row] = await tx
    .update(historyExtensions)
    .set({
      status: "running",
      nextRunAt: null,
      startedAt: sql`coalesce(${historyExtensions.startedAt}, now())`,
      updatedAt: sql`now()`,
    })
    .where(
      and(ownRow(ref), eq(historyExtensions.revision, ref.revision), inArray(historyExtensions.status, [...ACTIVE_STATUSES])),
    )
    .returning(STATE_COLUMNS);
  return row ? toState(row) : null;
}

export interface RecordExtensionChunkInput extends HistoryBackfillRef {
  chunkFrom: string;
  /** Phải bằng `next_chunk_to` hiện tại (chống ghi điểm dừng hai lần). */
  chunkTo: string;
  hasData: boolean;
  runId: string;
}

export type ExtensionProgress = Pick<HistoryExtensionState, "daysLoaded" | "nextChunkTo" | "emptyDays" | "sourceExhausted"> & {
  /** Hết phần phải nạp: lượt đang chạy hoặc vừa bị tạm dừng đều kết thúc, vì không còn gì để nạp tiếp. */
  finished: boolean;
};

/** Tiến độ sau khi khúc `[chunkFrom, chunkTo]` đã ghi xong. */
export function extensionProgressAfterChunk(
  current: Pick<HistoryExtensionState, "status" | "windowFrom" | "daysLoaded" | "emptyDays">,
  chunk: { chunkFrom: string; chunkTo: string; hasData: boolean },
): ExtensionProgress {
  const chunkLength = daysBetween(chunk.chunkFrom, chunk.chunkTo) + 1;
  const reachedEnd = chunk.chunkFrom <= current.windowFrom;
  const emptyDays = chunk.hasData ? 0 : current.emptyDays + chunkLength;
  const sourceExhausted = !reachedEnd && emptyDays >= HISTORY_EXHAUSTED_AFTER_DAYS;
  return {
    daysLoaded: current.daysLoaded + chunkLength,
    nextChunkTo: reachedEnd ? null : addDays(chunk.chunkFrom, -1),
    emptyDays,
    sourceExhausted,
    finished: (current.status === "running" || current.status === "paused") && (reachedEnd || sourceExhausted),
  };
}

/**
 * Ghi điểm dừng sau một khúc. Lượt thành `done` khi tới `window_from` hoặc nguồn hết dữ liệu, kể cả khi người dùng vừa
 * tạm dừng; còn khúc thì giữ `paused`, và `cancelled` luôn giữ nguyên. Null khi điểm dừng đã khác `chunkTo`.
 */
export async function recordHistoryExtensionChunk(
  tx: UserTransaction,
  input: RecordExtensionChunkInput,
): Promise<HistoryExtensionState | null> {
  const current = await readHistoryExtension(tx, input, { lock: true });
  if (!current || current.nextChunkTo !== input.chunkTo) return null;
  const { finished, ...progress } = extensionProgressAfterChunk(current, input);
  const [row] = await tx
    .update(historyExtensions)
    .set({
      ...progress,
      failures: 0,
      lastError: null,
      lastRunId: input.runId,
      ...(finished ? { status: "done", finishedAt: sql`now()` } : {}),
      updatedAt: sql`now()`,
    })
    .where(ownRow(input))
    .returning(STATE_COLUMNS);
  return row ? toState(row) : null;
}

/** Hẹn phần kế tiếp. Null khi người dùng đã dừng hoặc bắt đầu lượt khác. `error` có khi phải chờ vì lỗi tạm. */
export async function scheduleHistoryExtension(
  tx: UserTransaction,
  input: HistoryBackfillRef & { revision: number; nextRunAt: Date; error?: string },
): Promise<HistoryExtensionState | null> {
  const [row] = await tx
    .update(historyExtensions)
    .set({
      status: "pending",
      nextRunAt: input.nextRunAt,
      ...(input.error ? { lastError: input.error, failures: sql`${historyExtensions.failures} + 1` } : {}),
      updatedAt: sql`now()`,
    })
    .where(
      and(ownRow(input), eq(historyExtensions.revision, input.revision), eq(historyExtensions.status, "running")),
    )
    .returning(STATE_COLUMNS);
  return row ? toState(row) : null;
}

/** Dừng hẳn vì lỗi cần người dùng xử lý; điểm dừng giữ nguyên để bấm tiếp tục. */
export async function markHistoryExtensionFailed(
  tx: UserTransaction,
  input: HistoryBackfillRef & { revision: number; error: string },
): Promise<void> {
  await tx
    .update(historyExtensions)
    .set({ status: "failed", lastError: input.error, nextRunAt: null, finishedAt: sql`now()`, updatedAt: sql`now()` })
    .where(
      and(ownRow(input), eq(historyExtensions.revision, input.revision), eq(historyExtensions.status, "running")),
    );
}

/**
 * Khoảng ngày có số đo thật hay không: giấc ngủ, buổi tập, bước chân hoặc nhịp nghỉ. Không tính cân nặng, chu kỳ và
 * năng lượng nền, vì nguồn có thể trả chúng cả cho ngày không đeo đồng hồ.
 */
export async function hasWearDataBetween(
  tx: UserTransaction,
  ref: HistoryBackfillRef & { from: string; to: string },
): Promise<boolean> {
  const [day] = await tx
    .select({ id: dailyMetrics.id })
    .from(dailyMetrics)
    .where(
      and(
        eq(dailyMetrics.userId, ref.userId),
        eq(dailyMetrics.source, ref.source),
        gte(dailyMetrics.metricDate, ref.from),
        lte(dailyMetrics.metricDate, ref.to),
        or(gt(dailyMetrics.steps, 0), isNotNull(dailyMetrics.restingHrBpm)),
      ),
    )
    .limit(1);
  if (day) return true;
  const [sleep] = await tx
    .select({ id: sleeps.id })
    .from(sleeps)
    .where(
      and(
        eq(sleeps.userId, ref.userId),
        eq(sleeps.source, ref.source),
        gte(sleeps.sleepDate, ref.from),
        lte(sleeps.sleepDate, ref.to),
      ),
    )
    .limit(1);
  if (sleep) return true;
  const localDay = sql`(${activities.startAt} at time zone 'Asia/Ho_Chi_Minh')::date`;
  const [activity] = await tx
    .select({ id: activities.id })
    .from(activities)
    .where(
      and(
        eq(activities.userId, ref.userId),
        eq(activities.source, ref.source),
        sql`${localDay} between ${ref.from} and ${ref.to}`,
      ),
    )
    .limit(1);
  return activity !== undefined;
}
