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
  readSourceConnectionState,
  readSourceKey,
  recordSourceCheck,
  saveSourceKey,
  type ConnectionStatus,
  type DataSource,
  type SourceConnectionState,
  type SourceErrorCodeValue,
  type UserTransaction,
} from "@kinetiq/db";
import type { ConnectionCheckOutcome, HealthSourceRegistry } from "@kinetiq/sources";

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

export function toSourceConnection(source: DataSource, state: SourceConnectionState | null): SourceConnection {
  return SourceConnectionSchema.parse({
    source,
    status: state?.status ?? "not_connected",
    lastCheckedAt: state?.lastCheckedAt?.toISOString() ?? null,
    lastSyncedAt: state?.lastSyncedAt?.toISOString() ?? null,
    errorCode: state?.lastErrorCode ?? null,
    // Tiến độ nạp lịch sử do luồng nạp lịch sử bổ sung.
    historyBackfill: null,
  });
}

export class SourceConnectionService {
  private readonly now: () => Date;

  constructor(private readonly deps: SourceConnectionServiceDeps) {
    this.now = deps.now ?? (() => new Date());
  }

  /** Kết nối của chính người gọi; chưa có thì `not_connected`. Không bao giờ chứa key. */
  async get(user: SourceUser, source: DataSource): Promise<SourceConnection> {
    const state = await this.deps.runAsUser(user, (tx) => readSourceConnectionState(tx, { userId: user.id, source }));
    return toSourceConnection(source, state);
  }

  /** Lưu key mới (thay key cũ, về `unverified`) rồi kiểm tra ngay với nguồn. */
  async connect(user: SourceUser, source: DataSource, apiKey: string): Promise<ConnectionCheckResult> {
    await this.deps.runAsUser(user, (tx) =>
      saveSourceKey(tx, { userId: user.id, source, apiKey }, this.deps.encryptionKey),
    );
    const result = await this.check(user, source);
    if (!result) throw new Error("Kết nối vừa lưu đã biến mất trước khi kiểm tra");
    return result;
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

    const state = await this.deps.runAsUser(user, async (tx) => {
      await recordSourceCheck(tx, {
        ...ref,
        keyIv: loaded.state.keyIv,
        status: nextStatus(loaded.state.status, outcome),
        errorCode,
        checkedAt,
      });
      return readSourceConnectionState(tx, ref);
    });

    return ConnectionCheckResultSchema.parse({
      ok: outcome.ok,
      errorCode,
      message: outcome.ok ? null : outcome.message,
      retryAfterSec: retryAfter(outcome),
      checkedAt: checkedAt.toISOString(),
      connection: toSourceConnection(source, state),
    });
  }

  /** Xoá kết nối và key của chính người gọi; `false` khi chưa có kết nối. */
  disconnect(user: SourceUser, source: DataSource): Promise<boolean> {
    return this.deps.runAsUser(user, (tx) => deleteSourceConnection(tx, { userId: user.id, source }));
  }
}
