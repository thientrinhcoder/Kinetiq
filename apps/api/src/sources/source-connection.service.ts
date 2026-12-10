// Nghiệp vụ kết nối nguồn dữ liệu: lưu key mã hoá, kiểm tra với nguồn, ghi trạng thái, đọc, xoá.
// Lớp thuần (không phụ thuộc Nest) để API và lệnh dev `sources:connect-from-env` dùng chung.
// Không bao giờ ghi log; key bản rõ chỉ sống trong bộ nhớ giữa lúc đọc và lúc gọi nguồn.
import {
  ConnectionCheckResultSchema,
  SourceConnectionSchema,
  type ConnectionCheckResult,
  type SourceConnection,
} from "@kinetiq/contracts";
import {
  deleteSourceConnection,
  ensureHistoryBackfill,
  readHistoryBackfill,
  readSourceConnectionState,
  readSourceKey,
  recordSourceCheck,
  saveSourceKey,
  vietnamToday,
  type ConnectionStatus,
  type DataSource,
  type HistoryBackfillState,
  type SourceConnectionState,
  type SourceErrorCodeValue,
  type UserTransaction,
} from "@kinetiq/db";
import type { ConnectionCheckOutcome, HealthSourceRegistry } from "@kinetiq/sources";
import type { HistoryBackfillQueue } from "./history-backfill.queue.js";

/** Người dùng mà thao tác chạy dưới ngữ cảnh RLS của chính họ. */
export interface SourceUser {
  id: string;
  role?: string | null;
}

/** Chạy `fn` trong transaction mang ngữ cảnh RLS của `user` (API: `UserContextService.run`). */
export type RunAsUser = <T>(user: SourceUser, fn: (tx: UserTransaction) => Promise<T>) => Promise<T>;

export interface SourceConnectionServiceDeps {
  runAsUser: RunAsUser;
  /** Một instance cho cả tiến trình để cache token và giãn cách lời gọi của adapter có tác dụng. */
  registry: HealthSourceRegistry;
  /** Khoá ứng dụng từ `loadEncryptionKey()`. */
  encryptionKey: Buffer;
  /**
   * Hàng đợi nạp lịch sử lần đầu. Có thì lần kết nối thành công đầu tiên (chưa có tiến độ `done`)
   * tạo tiến độ `pending` và xếp job; bỏ trống (lệnh dev) thì không tạo gì.
   */
  historyBackfill?: HistoryBackfillQueue;
  /** Báo lỗi không chặn kết nối (xếp job thất bại); API ghi log, không chứa key. */
  reportError?: (message: string, error: unknown) => void;
  now?: () => Date;
}

/** Key đã lưu không giải mã được (khoá ứng dụng đã đổi hoặc dữ liệu hỏng): người dùng phải dán lại. */
export const UNREADABLE_KEY_MESSAGE =
  "Không đọc được key Garmin đã lưu. Hãy tạo key mới trong Garmin Connect rồi dán lại.";

/** Trạng thái mới sau một lần kiểm tra; lỗi tạm thời (429, 5xx) giữ nguyên trạng thái trước đó. */
export function nextStatus(previous: ConnectionStatus, outcome: ConnectionCheckOutcome): ConnectionStatus {
  if (outcome.ok) return "active";
  switch (outcome.errorCode) {
    case "INVALID_KEY":
      return "invalid";
    case "KEY_EXPIRED":
      return "needs_reauth";
    default:
      return previous;
  }
}

/** Kết nối từng chạy được: nguồn từ chối key lúc này nghĩa là key hết hạn, không phải key sai. */
export function wasPreviouslyActive(status: ConnectionStatus): boolean {
  return status === "active" || status === "needs_reauth";
}

/** `retryAfterSec` theo hợp đồng: số nguyên ≥ 1 và chỉ đi kèm RATE_LIMITED. */
function retryAfter(outcome: ConnectionCheckOutcome): number | null {
  if (outcome.ok || outcome.errorCode !== "RATE_LIMITED" || outcome.retryAfterSec === undefined) return null;
  const seconds = Math.ceil(outcome.retryAfterSec);
  return Number.isFinite(seconds) && seconds >= 1 ? seconds : null;
}

/** Tiến độ nạp lịch sử theo hợp đồng; null khi chưa kết nối hoặc chưa có tiến độ. */
export function toHistoryBackfill(
  backfill: HistoryBackfillState | null,
): SourceConnection["historyBackfill"] {
  if (!backfill) return null;
  return {
    status: backfill.status,
    daysLoaded: backfill.daysLoaded,
    daysTotal: backfill.daysTotal,
    lastError: backfill.lastError,
  };
}

export function toSourceConnection(
  source: DataSource,
  state: SourceConnectionState | null,
  backfill: HistoryBackfillState | null = null,
): SourceConnection {
  return SourceConnectionSchema.parse({
    source,
    status: state?.status ?? "not_connected",
    lastCheckedAt: state?.lastCheckedAt?.toISOString() ?? null,
    lastSyncedAt: state?.lastSyncedAt?.toISOString() ?? null,
    errorCode: state?.lastErrorCode ?? null,
    // Chưa kết nối thì không có tiến độ (kể cả khi tiến độ cũ còn sau khi ngắt kết nối).
    historyBackfill: state ? toHistoryBackfill(backfill) : null,
  });
}

export class SourceConnectionService {
  private readonly now: () => Date;

  constructor(private readonly deps: SourceConnectionServiceDeps) {
    this.now = deps.now ?? (() => new Date());
  }

  /** Kết nối của chính người gọi; chưa có thì `not_connected`. Không bao giờ chứa key. */
  async get(user: SourceUser, source: DataSource): Promise<SourceConnection> {
    const ref = { userId: user.id, source };
    const [state, backfill] = await this.deps.runAsUser(user, async (tx) => [
      await readSourceConnectionState(tx, ref),
      await readHistoryBackfill(tx, ref),
    ] as const);
    return toSourceConnection(source, state, backfill);
  }

  /** Lưu key mới (thay key cũ, về `unverified`) rồi kiểm tra ngay với nguồn. */
  async connect(user: SourceUser, source: DataSource, apiKey: string): Promise<ConnectionCheckResult> {
    await this.deps.runAsUser(user, (tx) =>
      saveSourceKey(tx, { userId: user.id, source, apiKey }, this.deps.encryptionKey),
    );
    const result = await this.check(user, source);
    if (!result) throw new Error("Kết nối vừa lưu đã biến mất trước khi kiểm tra");
    if (!result.ok || !this.deps.historyBackfill) return result;
    const historyBackfill = await this.startHistoryBackfill(user, source);
    return ConnectionCheckResultSchema.parse({
      ...result,
      connection: { ...result.connection, historyBackfill: toHistoryBackfill(historyBackfill) },
    });
  }

  /**
   * Kết nối thành công: tạo tiến độ `pending` (28 ngày tới hôm nay giờ Việt Nam) nếu chưa có, rồi
   * xếp job `history-backfill` id cố định `<user>:<nguồn>:backfill` khi tiến độ chưa `done`. Gửi trùng
   * không sinh job thứ hai; job cũ đã thất bại hết lượt thì được thử lại. Xếp job lỗi không làm hỏng
   * kết nối: tiến độ ở `pending`, lần kết nối sau xếp lại.
   */
  private async startHistoryBackfill(user: SourceUser, source: DataSource): Promise<HistoryBackfillState> {
    const ref = { userId: user.id, source };
    const backfill = await this.deps.runAsUser(user, (tx) =>
      ensureHistoryBackfill(tx, { ...ref, endDate: vietnamToday(this.now()) }),
    );
    if (backfill.status === "done") return backfill;
    try {
      await this.deps.historyBackfill!.enqueue(ref);
    } catch (error) {
      this.deps.reportError?.("Không xếp được job nạp lịch sử", error);
    }
    return backfill;
  }

  /**
   * Kiểm tra key đang lưu với nguồn và ghi `status`, `last_error_code`, `last_checked_at`. `null` khi
   * người gọi chưa kết nối. Lời gọi nguồn nằm ngoài transaction để không giữ kết nối database khi chờ.
   */
  async check(user: SourceUser, source: DataSource): Promise<ConnectionCheckResult | null> {
    const ref = { userId: user.id, source };
    const loaded = await this.deps.runAsUser(user, async (tx) => {
      const state = await readSourceConnectionState(tx, ref);
      if (!state) return null;
      try {
        const stored = await readSourceKey(tx, ref, this.deps.encryptionKey);
        return { state, apiKey: stored?.apiKey ?? null };
      } catch {
        // Lời lỗi giải mã không chứa key; không ném tiếp để người dùng nhận hướng dẫn dán lại.
        return { state, apiKey: null };
      }
    });
    if (!loaded) return null;

    const outcome: ConnectionCheckOutcome = loaded.apiKey
      ? await this.deps.registry
          .get(source)
          .checkConnection({ apiKey: loaded.apiKey, previouslyActive: wasPreviouslyActive(loaded.state.status) })
      : { ok: false, errorCode: "INVALID_KEY", message: UNREADABLE_KEY_MESSAGE };
    const checkedAt = this.now();
    const errorCode: SourceErrorCodeValue | null = outcome.ok ? null : outcome.errorCode;

    const [state, backfill] = await this.deps.runAsUser(user, async (tx) => {
      await recordSourceCheck(tx, {
        ...ref,
        keyIv: loaded.state.keyIv,
        status: nextStatus(loaded.state.status, outcome),
        errorCode,
        checkedAt,
      });
      return [await readSourceConnectionState(tx, ref), await readHistoryBackfill(tx, ref)] as const;
    });

    return ConnectionCheckResultSchema.parse({
      ok: outcome.ok,
      errorCode,
      message: outcome.ok ? null : outcome.message,
      retryAfterSec: retryAfter(outcome),
      checkedAt: checkedAt.toISOString(),
      connection: toSourceConnection(source, state, backfill),
    });
  }

  /** Xoá kết nối và key của chính người gọi; `false` khi chưa có kết nối. */
  disconnect(user: SourceUser, source: DataSource): Promise<boolean> {
    return this.deps.runAsUser(user, (tx) => deleteSourceConnection(tx, { userId: user.id, source }));
  }
}
