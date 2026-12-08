// Một lần đồng bộ của một người: mở hoặc nhận `sync_runs`, đọc key đã mã hoá, kéo dữ liệu nguồn,
// lưu `raw_payloads`, chuẩn hoá từ chính các dòng thô đã lưu rồi ghi bốn bảng chuẩn hoá, đóng
// `sync_runs`. Mọi truy cập bảng cá nhân qua `withUserContext` với `userId` của người đang đồng bộ.
// Không phụ thuộc pg-boss: handler của hàng đợi (luồng lịch, `POST /api/sync`, nạp lịch sử) gọi hàm này.
import {
  loadEncryptionKey,
  markSourceNeedsReauth,
  rawPayloads,
  readSourceKey,
  syncRuns,
  withUserContext,
  type DataSource,
  type Database,
  type SyncTrigger,
  type UserContext,
  type UserTransaction,
} from "@kinetiq/db";
import {
  createDefaultRegistry,
  isSourceError,
  type HealthSourceRegistry,
  type RawSourcePayload,
  type SourceErrorCode,
} from "@kinetiq/sources";
import { and, eq, ne, sql } from "drizzle-orm";
import { canonicalHash } from "./canonical-json.js";
import { normalizeStoredRange, type NormalizedCounts } from "./normalized-store.js";
import { assertDateRange } from "./date-range.js";

/**
 * Hàng đợi tối thiểu (khớp `PgBoss#send`) để xếp job tiếp theo. Chưa dùng ở bản này; giữ trong chữ ký
 * để luồng dữ liệu về muộn xếp `recompute-scores` mà không đổi lời gọi.
 */
export interface SyncJobQueue {
  send(name: string, data: object, options?: object): Promise<string | null>;
}

export interface SyncUserInput {
  userId: string;
  source: DataSource;
  trigger: SyncTrigger;
  /** Ngày lịch giờ Việt Nam `YYYY-MM-DD`, gồm hai đầu; tối đa 30 ngày (giới hạn của adapter). */
  from: string;
  to: string;
  /** Dòng `sync_runs` đã tạo sẵn (ví dụ `POST /api/sync` tạo `queued`); bỏ trống thì tạo dòng mới. */
  runId?: string;
}

/** Cách đóng `sync_runs` sau khi nguồn trả 429: chờ thử lại (`queued`) hoặc dừng hẳn (`failed`). */
export interface RateLimitedOutcome {
  status: "queued" | "failed";
  /** Lời tiếng Việt ghi vào `sync_runs.error_message`. */
  message: string;
}

export interface SyncUserDeps {
  /** Mặc định: registry dùng chung của tiến trình (`GARMIN_PERSONAL_API_BASE_URL`). */
  registry?: HealthSourceRegistry;
  /** Mặc định: `loadEncryptionKey()` đọc `KINETIQ_ENCRYPTION_KEY` một lần. */
  encryptionKey?: Buffer;
  /**
   * Gọi khi nguồn trả 429, trước khi đóng dòng `sync_runs`, để code gọi xếp lần thử lại và chọn trạng
   * thái: `queued` thì dòng đi thẳng `running` → `queued` (màn "Đồng bộ ngay" không thấy `failed` thoáng
   * qua). Không được ném; bỏ trống thì `failed` với lời của nguồn.
   */
  onRateLimited?: (info: { runId: string; retryAfterSec?: number }) => Promise<RateLimitedOutcome>;
}

export interface SyncUserCounts extends NormalizedCounts {
  rawPayloads: number;
}

export type SyncUserResult =
  | { runId: string; status: "succeeded"; counts: SyncUserCounts }
  | {
      runId: string;
      status: "failed";
      /** Mã lỗi nguồn khi lỗi đến từ nguồn (`RATE_LIMITED`, `KEY_EXPIRED`, …); lỗi khác là `undefined`. */
      errorCode?: SourceErrorCode;
      /** Lời tiếng Việt đã ghi vào `sync_runs.error_message`. */
      errorMessage: string;
      /** Giây chờ nguồn yêu cầu khi bị 429 (nếu nguồn báo). */
      retryAfterSec?: number;
      /** `true` khi 429 và `onRateLimited` đã xếp lần thử lại: dòng `sync_runs` đang `queued`, chưa kết thúc. */
      retryQueued?: boolean;
      /** Lỗi gốc để code gọi ghi log; không chứa key hay token. */
      cause: unknown;
    };

/** Lỗi đồng bộ có lời tiếng Việt cho người dùng, không do nguồn trả. */
export class SyncFailure extends Error {
  override readonly name = "SyncFailure";
}

export const MESSAGE_NOT_CONNECTED = "Chưa kết nối Garmin. Hãy dán key Garmin ở mục Tôi → Garmin rồi thử lại.";
export const MESSAGE_KEY_INVALID =
  "Key Garmin đã lưu không hợp lệ nên không đồng bộ được. Hãy dán lại key ở mục Tôi → Garmin.";
export const MESSAGE_NEEDS_REAUTH =
  "Key Garmin đã hết hạn nên Kinetiq tạm dừng đồng bộ. Hãy tạo key mới trên Garmin Connect rồi dán lại ở mục Tôi → Garmin.";
export const MESSAGE_UNEXPECTED = "Đồng bộ thất bại do lỗi hệ thống. Kinetiq sẽ thử lại ở lần đồng bộ sau.";

const WORKER_ROLE = "member" as const;

let sharedRegistry: HealthSourceRegistry | undefined;
let sharedEncryptionKey: Buffer | undefined;

/** Một registry cho cả tiến trình để cache token và giãn cách gọi của adapter có tác dụng. */
function defaultRegistry(): HealthSourceRegistry {
  sharedRegistry ??= createDefaultRegistry(process.env);
  return sharedRegistry;
}

function defaultEncryptionKey(): Buffer {
  sharedEncryptionKey ??= loadEncryptionKey();
  return sharedEncryptionKey;
}

/**
 * Ghi hoặc cập nhật bản thô theo khoá `(user_id, source, endpoint, window_start)`. Đồng bộ lại cùng
 * cửa sổ không thêm dòng: băm trùng thì chỉ cập nhật `fetched_at` (payload và `updated_at` giữ
 * nguyên); băm khác thì thay payload và `updated_at`. `window_end` luôn theo lần kéo mới nhất (cùng
 * cửa sổ thì không đổi).
 */
export async function upsertRawPayloads(
  tx: UserTransaction,
  owner: { userId: string; source: DataSource },
  payloads: readonly RawSourcePayload[],
): Promise<number> {
  // Tên cột viết đầy đủ `raw_payloads.` để không nhập nhằng với `excluded.` trong `on conflict`.
  const keepIfUnchanged = (column: string, changed = `excluded.${column}`) =>
    sql.raw(`case when raw_payloads.payload_hash = excluded.payload_hash then raw_payloads.${column} else ${changed} end`);
  for (const p of payloads) {
    const row = {
      userId: owner.userId,
      source: owner.source,
      endpoint: p.endpoint,
      windowStart: p.windowStart,
      windowEnd: p.windowEnd,
      payload: p.payload,
      payloadHash: canonicalHash(p.payload),
    };
    await tx
      .insert(rawPayloads)
      .values(row)
      .onConflictDoUpdate({
        target: [rawPayloads.userId, rawPayloads.source, rawPayloads.endpoint, rawPayloads.windowStart],
        set: {
          windowEnd: sql`excluded.window_end`,
          payload: keepIfUnchanged("payload"),
          payloadHash: sql`excluded.payload_hash`,
          fetchedAt: sql`now()`,
          updatedAt: keepIfUnchanged("updated_at", "now()"),
        },
      });
  }
  return payloads.length;
}

/** Chuyển `sync_runs` sang `running`: dòng có sẵn (chưa `succeeded`) hoặc dòng mới. */
async function startRun(tx: UserTransaction, input: SyncUserInput): Promise<string> {
  if (input.runId) {
    const [row] = await tx
      .update(syncRuns)
      .set({ status: "running", startedAt: sql`now()`, finishedAt: null, errorMessage: null, updatedAt: sql`now()` })
      .where(
        and(
          eq(syncRuns.id, input.runId),
          eq(syncRuns.userId, input.userId),
          eq(syncRuns.source, input.source),
          ne(syncRuns.status, "succeeded"),
        ),
      )
      .returning({ id: syncRuns.id });
    if (!row) {
      throw new Error(`sync_runs ${input.runId} không tồn tại, không thuộc người này hoặc đã hoàn tất`);
    }
    return row.id;
  }
  const [row] = await tx
    .insert(syncRuns)
    .values({
      userId: input.userId,
      source: input.source,
      trigger: input.trigger,
      status: "running",
      startedAt: sql`now()`,
    })
    .returning({ id: syncRuns.id });
  return row!.id;
}

/** Lần chạy chờ thử lại: về `queued`, xoá mốc bắt đầu và kết thúc, giữ lời chờ trong `error_message`. */
async function requeueRun(tx: UserTransaction, runId: string, message: string): Promise<void> {
  await tx
    .update(syncRuns)
    .set({ status: "queued", startedAt: null, finishedAt: null, errorMessage: message, updatedAt: sql`now()` })
    .where(eq(syncRuns.id, runId));
}

async function finishRun(tx: UserTransaction, runId: string, errorMessage: string | null): Promise<void> {
  await tx
    .update(syncRuns)
    .set({
      status: errorMessage === null ? "succeeded" : "failed",
      finishedAt: sql`now()`,
      errorMessage,
      updatedAt: sql`now()`,
    })
    .where(eq(syncRuns.id, runId));
}

/**
 * Đồng bộ một người cho khoảng `[from, to]`. Lỗi nguồn, thiếu key hay lỗi khi ghi đều kết thúc
 * `sync_runs` ở `failed` với lời tiếng Việt và được trả trong kết quả (không ném), để handler hàng
 * đợi tự quyết định thử lại. Chỉ ném khi đầu vào sai hoặc không mở được `sync_runs`.
 */
export async function syncUser(
  db: Database,
  _queue: SyncJobQueue | undefined,
  input: SyncUserInput,
  deps: SyncUserDeps = {},
): Promise<SyncUserResult> {
  assertDateRange(input);
  const context: UserContext = { userId: input.userId, role: WORKER_ROLE };
  const runId = await withUserContext(db, context, (tx) => startRun(tx, input));

  try {
    const encryptionKey = deps.encryptionKey ?? defaultEncryptionKey();
    const stored = await withUserContext(db, context, (tx) =>
      readSourceKey(tx, { userId: input.userId, source: input.source }, encryptionKey),
    );
    if (!stored) throw new SyncFailure(MESSAGE_NOT_CONNECTED);
    if (stored.status === "invalid") throw new SyncFailure(MESSAGE_KEY_INVALID);
    // Key đã hết hạn: dừng ngay, không gọi nguồn, chờ người dùng nhập key mới.
    if (stored.status === "needs_reauth") throw new SyncFailure(MESSAGE_NEEDS_REAUTH);

    const source = (deps.registry ?? defaultRegistry()).get(input.source);
    const payloads = await source.fetchWindow(
      { apiKey: stored.apiKey, previouslyActive: stored.status === "active" },
      { from: input.from, to: input.to },
    );

    const counts = await withUserContext(db, context, async (tx) => {
      const owner = { userId: input.userId, source: input.source };
      const raw = await upsertRawPayloads(tx, owner, payloads);
      const normalized = await normalizeStoredRange(tx, { ...owner, from: input.from, to: input.to });
      await finishRun(tx, runId, null);
      return { rawPayloads: raw, ...normalized };
    });
    return { runId, status: "succeeded", counts };
  } catch (err) {
    let errorMessage = isSourceError(err) || err instanceof SyncFailure ? err.message : MESSAGE_UNEXPECTED;
    let retryQueued = false;
    if (isSourceError(err) && err.code === "RATE_LIMITED" && deps.onRateLimited) {
      const outcome = await deps.onRateLimited({
        runId,
        ...(err.retryAfterSec === undefined ? {} : { retryAfterSec: err.retryAfterSec }),
      });
      errorMessage = outcome.message;
      retryQueued = outcome.status === "queued";
    }
    await withUserContext(db, context, async (tx) => {
      // Key từng chạy nay bị Garmin từ chối: chuyển kết nối sang needs_reauth đúng một lần, không thử lại.
      if (isSourceError(err) && err.code === "KEY_EXPIRED") {
        await markSourceNeedsReauth(tx, { userId: input.userId, source: input.source });
      }
      if (retryQueued) await requeueRun(tx, runId, errorMessage);
      else await finishRun(tx, runId, errorMessage);
    });
    return {
      runId,
      status: "failed",
      errorMessage,
      ...(retryQueued ? { retryQueued } : {}),
      ...(isSourceError(err) ? { errorCode: err.code } : {}),
      ...(isSourceError(err) && err.retryAfterSec !== undefined ? { retryAfterSec: err.retryAfterSec } : {}),
      cause: err,
    };
  }
}
