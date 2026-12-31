// Nạp thêm lịch sử Garmin cũ do chính người dùng bấm: đọc tiến độ, bắt đầu, tạm dừng, tiếp tục, huỷ. Không route nào ở
// đây gọi Garmin; worker kéo theo hàng đợi. Không bao giờ tự bắt đầu cho người chưa bấm.
import { HttpStatus } from "@nestjs/common";
import {
  GarminHistorySchema,
  HISTORY_LOAD_RANGE_DAYS,
  HISTORY_LOAD_RANGES,
  type GarminHistory,
  type HistoryLoadOption,
  type HistoryLoadRange,
} from "@kinetiq/contracts";
import {
  addDays,
  cancelHistoryExtension,
  HISTORY_EXTENSION_CHUNK_DAYS,
  isHistoryExtensionActive,
  loadedFromOf,
  pauseHistoryExtension,
  readHistoryBackfill,
  readHistoryExtension,
  readSourceConnectionState,
  resumeHistoryExtension,
  startHistoryExtension,
  vietnamToday,
  type DataSource,
  type HistoryBackfillState,
  type HistoryExtensionState,
  type SourceConnectionState,
  type UserTransaction,
} from "@kinetiq/db";
import { FIRST_PART_CHUNKS, NIGHT_PART_CHUNKS } from "@kinetiq/worker";
import { ApiException } from "../common/api-exception.js";
import type { HistoryExtendQueue } from "./garmin-history.queue.js";
import type { RunAsUser, SourceUser } from "./source-connection.service.js";

const SOURCE: DataSource = "garmin";

/** Đo thật: 28 ngày mất khoảng 9 phút ở nhịp 2 giây một lời gọi. */
const MINUTES_PER_DAY_LOADED = 9 / 28;

export interface GarminHistoryServiceDeps {
  runAsUser: RunAsUser;
  queue: HistoryExtendQueue;
  now?: () => Date;
}

interface Snapshot {
  connection: SourceConnectionState | null;
  initial: HistoryBackfillState | null;
  extension: HistoryExtensionState | null;
}

/** Ước tính cho `days` ngày: phần đầu chạy ngay, phần còn lại mỗi đêm một phần. */
export function estimateHistoryLoad(days: number): Pick<HistoryLoadOption, "estimatedMinutes" | "estimatedNights"> {
  const chunks = Math.ceil(days / HISTORY_EXTENSION_CHUNK_DAYS);
  return {
    estimatedMinutes: Math.max(1, Math.ceil(days * MINUTES_PER_DAY_LOADED)),
    estimatedNights: Math.ceil(Math.max(0, chunks - FIRST_PART_CHUNKS) / NIGHT_PART_CHUNKS),
  };
}

/** Lựa chọn còn cũ hơn `loadedFrom`; lựa chọn đã nạp đủ thì bỏ. */
export function historyLoadOptions(today: string, loadedFrom: string): HistoryLoadOption[] {
  return HISTORY_LOAD_RANGES.flatMap((range) => {
    const from = addDays(today, -(HISTORY_LOAD_RANGE_DAYS[range] - 1));
    const days = (Date.parse(loadedFrom) - Date.parse(from)) / 86_400_000;
    return days >= 1 ? [{ range, from, days, ...estimateHistoryLoad(days) }] : [];
  });
}

const isConnected = (state: SourceConnectionState | null): boolean =>
  state !== null && (state.status === "active" || state.status === "unverified");

export function toGarminHistory({ connection, initial, extension }: Snapshot, today: string): GarminHistory {
  const loadedFrom = initial?.status === "done" ? loadedFromOf(initial.windowFrom, extension) : null;
  const blockedBy = !isConnected(connection) ? "not_connected" : loadedFrom === null ? "initial_load" : null;
  // Nguồn đã hết: những ngày trống cuối cùng đã hỏi không phải là ngày có dữ liệu.
  const shownFrom = loadedFrom && extension?.sourceExhausted ? addDays(loadedFrom, extension.emptyDays) : loadedFrom;
  return GarminHistorySchema.parse({
    source: SOURCE,
    loadedFrom: shownFrom,
    blockedBy,
    options: blockedBy === null && loadedFrom ? historyLoadOptions(today, loadedFrom) : [],
    load: extension && {
      status: extension.status,
      from: extension.windowFrom,
      to: extension.windowTo,
      daysLoaded: extension.daysLoaded,
      daysTotal: extension.daysTotal,
      sourceExhausted: extension.sourceExhausted,
      nextRunAt: extension.nextRunAt?.toISOString() ?? null,
      lastError: extension.lastError,
      startedAt: extension.startedAt?.toISOString() ?? null,
      finishedAt: extension.finishedAt?.toISOString() ?? null,
    },
  });
}

const conflict = (message: string) => new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);

export class GarminHistoryService {
  private readonly now: () => Date;

  constructor(private readonly deps: GarminHistoryServiceDeps) {
    this.now = deps.now ?? (() => new Date());
  }

  get(user: SourceUser): Promise<GarminHistory> {
    return this.deps.runAsUser(user, (tx) => this.read(tx, user));
  }

  /** Bắt đầu hoặc đào sâu thêm. Đổi tiến độ và xếp phần đầu trong một transaction. */
  start(user: SourceUser, range: HistoryLoadRange): Promise<GarminHistory> {
    const ref = { userId: user.id, source: SOURCE };
    return this.deps.runAsUser(user, async (tx) => {
      const { initial, extension } = await this.requireReady(tx, user);
      if (isHistoryExtensionActive(extension) || extension?.status === "paused") {
        throw conflict("Đang có một lần nạp lịch sử chưa xong. Hãy chờ, nạp tiếp hoặc huỷ lần đó trước.");
      }
      const windowFrom = addDays(this.today(), -(HISTORY_LOAD_RANGE_DAYS[range] - 1));
      if (loadedFromOf(initial.windowFrom, extension) <= windowFrom) throw conflict("Khoảng này đã được nạp rồi.");
      const started = await startHistoryExtension(tx, {
        ...ref,
        initialFrom: initial.windowFrom,
        windowFrom,
        nextRunAt: this.now(),
      });
      await this.enqueue(tx, user, started);
      return this.read(tx, user);
    });
  }

  pause(user: SourceUser): Promise<GarminHistory> {
    return this.deps.runAsUser(user, async (tx) => {
      const changed = await pauseHistoryExtension(tx, { userId: user.id, source: SOURCE });
      if (!changed) throw conflict("Không có lần nạp lịch sử nào đang chạy để tạm dừng.");
      return this.read(tx, user);
    });
  }

  resume(user: SourceUser): Promise<GarminHistory> {
    return this.deps.runAsUser(user, async (tx) => {
      const { extension } = await this.requireReady(tx, user);
      // Khúc cuối vừa xong sau khi người dùng tạm dừng: màn hình chưa kịp đọc lại, không phải lỗi.
      if (extension?.status === "done") return this.read(tx, user);
      const resumed = await resumeHistoryExtension(tx, { userId: user.id, source: SOURCE }, this.now());
      if (!resumed) throw conflict("Không có lần nạp lịch sử nào đang dừng để nạp tiếp.");
      if (resumed.status === "pending") await this.enqueue(tx, user, resumed);
      return this.read(tx, user);
    });
  }

  cancel(user: SourceUser): Promise<GarminHistory> {
    return this.deps.runAsUser(user, async (tx) => {
      const cancelled = await cancelHistoryExtension(tx, { userId: user.id, source: SOURCE });
      if (!cancelled) throw conflict("Không có lần nạp lịch sử nào để huỷ.");
      return this.read(tx, user);
    });
  }

  private today(): string {
    return vietnamToday(this.now());
  }

  private async snapshot(tx: UserTransaction, user: SourceUser, lock = false): Promise<Snapshot> {
    const ref = { userId: user.id, source: SOURCE };
    return {
      connection: await readSourceConnectionState(tx, ref),
      initial: await readHistoryBackfill(tx, ref),
      extension: await readHistoryExtension(tx, ref, { lock }),
    };
  }

  private async read(tx: UserTransaction, user: SourceUser): Promise<GarminHistory> {
    return toGarminHistory(await this.snapshot(tx, user), this.today());
  }

  private async requireReady(tx: UserTransaction, user: SourceUser) {
    const { connection, initial, extension } = await this.snapshot(tx, user, true);
    if (!isConnected(connection)) {
      const message = "Chưa có kết nối Garmin dùng được. Hãy dán key rồi nạp lịch sử.";
      throw new ApiException(HttpStatus.CONFLICT, "SOURCE_NOT_CONNECTED", message, [{ path: "source", message }]);
    }
    if (initial?.status !== "done") {
      throw conflict("Kinetiq chưa nạp xong 28 ngày đầu. Hãy chờ xong rồi nạp thêm lịch sử cũ.");
    }
    return { initial, extension };
  }

  private async enqueue(tx: UserTransaction, user: SourceUser, state: HistoryExtensionState): Promise<void> {
    if (!state.nextChunkTo) throw new Error("Tiến độ vừa bắt đầu phải còn điểm dừng");
    await this.deps.queue.enqueue(
      tx,
      { userId: user.id, source: SOURCE, revision: state.revision, maxChunks: FIRST_PART_CHUNKS },
      state.nextChunkTo,
    );
  }
}
