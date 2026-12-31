// Một lần đồng bộ của một người: mở hoặc nhận `sync_runs`, đọc key đã mã hoá, kéo dữ liệu nguồn (chi tiết
// buổi tập cho buổi chưa có bản thô chi tiết và cho mọi buổi của `ACTIVITY_DETAIL_REFRESH_DAYS` ngày gần nhất;
// chi tiết một buổi lỗi riêng thì bỏ qua buổi đó, ghi cảnh báo, kéo lại lần sau),
// lưu `raw_payloads`, chuẩn hoá từ chính các dòng thô đã lưu rồi thay các dòng chuẩn hoá của khoảng và
// upsert hồ sơ nhịp tim (`source_hr_profiles`),
// xếp job `recompute-scores` cho các ngày sinh lý có dữ liệu đổi (dữ liệu về muộn) và, khi HRmax hay mốc vùng
// nhịp tim đổi, cho 28 ngày gần nhất; đóng `sync_runs`. Mọi truy cập bảng cá nhân qua `withUserContext` với `userId` của người đang đồng bộ.
// Không phụ thuộc pg-boss: handler của hàng đợi (luồng lịch, `POST /api/sync`, nạp lịch sử) gọi hàm này.
import { randomUUID } from "node:crypto";
import {
  loadEncryptionKey,
  markSourceNeedsReauth,
  rawPayloads,
  readSourceKey,
  sourceHrProfiles,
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
  vietnamDateOf,
} from "@kinetiq/sources";
import { and, eq, ne, sql } from "drizzle-orm";
import { transactionExecutor } from "../boss.js";
import { sendRecomputeScores, type JobSender } from "../queues.js";
import { canonicalHash } from "./canonical-json.js";
import {
  changedPhysiologicalDays,
  daysThrough,
  hrProfileChanged,
  mergeDays,
  recentDays,
  type HrProfileScoringFields,
} from "./changed-days.js";
import {
  normalizeRows,
  readKnownActivityDetailIds,
  readRawPayloads,
  replaceHrProfile,
  replaceNormalizedRange,
  type NormalizedCounts,
  type UserSourceRange,
} from "./normalized-store.js";
import { assertDateRange } from "./date-range.js";

/**
 * Hàng đợi tối thiểu (khớp `PgBoss#send`) để xếp `recompute-scores` khi dữ liệu đổi. Bỏ trống (lệnh dev
 * không có pg-boss) thì vẫn tính ngày đổi nhưng không xếp job.
 */
export type SyncJobQueue = JobSender;

export interface SyncUserInput {
  userId: string;
  source: DataSource;
  trigger: SyncTrigger;
  /** Ngày lịch giờ Việt Nam `YYYY-MM-DD`, gồm hai đầu; tối đa 30 ngày (giới hạn của adapter). */
  from: string;
  to: string;
  /** Dòng `sync_runs` đã tạo sẵn (ví dụ `POST /api/sync` tạo `queued`); bỏ trống thì tạo dòng mới. */
  runId?: string;
  /**
   * Lần chạy chia nhiều khúc dùng chung một dòng `sync_runs`: mỗi khúc commit dữ liệu riêng, chỉ khúc `last` đóng dòng
   * `succeeded`. Nhờ vậy lần thành công gần nhất chỉ đổi khi cả cửa sổ đã lấp xong. Bỏ trống là một khúc duy nhất.
   * `through` là ngày cuối cả cửa sổ: các ngày sau khúc dùng nó làm nền nên được tính lại cùng.
   */
  chunk?: { last: boolean; through: string };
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
  /** Mốc "hôm nay" cho 28 ngày tính lại khi hồ sơ nhịp tim đổi; mặc định đồng hồ hệ thống. */
  now?: Date;
}

export interface SyncUserCounts extends NormalizedCounts {
  rawPayloads: number;
  /** Buổi tập bị bỏ chi tiết ở lần này vì lỗi riêng của buổi đó (403, 5xx, hết giờ chờ); kéo lại lần sau. */
  activityDetailsSkipped: number;
  /** 1 khi lần này ghi `source_hr_profiles` (có bộ vùng dùng được), 0 khi không. */
  sourceHrProfiles: number;
  /** Bản thô mới hoặc có băm khác lần trước. */
  rawPayloadsChanged: number;
}

export interface RawUpsertResult {
  written: number;
  /** Dòng mới hoặc có băm khác (payload và `updated_at` đã thay). */
  changed: number;
}

export type SyncUserResult =
  | {
      runId: string;
      status: "succeeded";
      counts: SyncUserCounts;
      /** Ngày sinh lý có dữ liệu chuẩn hoá đổi (thêm, sửa, xoá) ở lần này; rỗng khi không có gì đổi. */
      changedDays: string[];
      /** HRmax hoặc mốc vùng nhịp tim (`source_hr_profiles`) đổi ở lần này: job tính lại gồm 28 ngày gần nhất. */
      hrProfileChanged: boolean;
      /** Ngày đã xếp vào job `recompute-scores`: ngày dữ liệu đổi, cộng 28 ngày gần nhất khi hồ sơ đổi. */
      recomputeDays: string[];
      /**
       * Id job `recompute-scores` đã xếp cùng transaction; `null` khi không có ngày đổi, không truyền hàng
       * đợi, hoặc job cùng lần chạy đã có.
       */
      recomputeJobId: string | null;
    }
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
      /** Job tính lại của các khúc đã ghi trước khúc lỗi (lần chạy chia khúc). */
      recomputeJobId?: string | null;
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

/**
 * Buổi tập bắt đầu trong số ngày gần nhất này (theo giờ Việt Nam, gồm hôm nay) luôn được kéo lại chi tiết,
 * kể cả khi đã có bản thô: người dùng hay sửa buổi tập (cắt bớt, RPE, cảm nhận) trên Garmin Connect ngay
 * sau khi tập. Bằng cửa sổ đồng bộ thường (`SYNC_WINDOW_DAYS` ở `sync-window.ts`); buổi cũ hơn chỉ kéo khi chưa có.
 */
export const ACTIVITY_DETAIL_REFRESH_DAYS = 3;

/** Ngày đầu (giờ Việt Nam) của khoảng kéo lại chi tiết buổi tập tính tới `now`. */
export function activityDetailRefreshFrom(now: Date): string {
  return recentDays(vietnamDateOf(now), ACTIVITY_DETAIL_REFRESH_DAYS)[0]!;
}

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
 * cửa sổ thì không đổi). Trả số dòng đã ghi và số dòng mới hoặc đổi băm (`updated_at = now()`).
 */
export async function upsertRawPayloads(
  tx: UserTransaction,
  owner: { userId: string; source: DataSource },
  payloads: readonly RawSourcePayload[],
): Promise<RawUpsertResult> {
  let changed = 0;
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
    const [written] = await tx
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
      })
      .returning({ changed: sql<boolean>`raw_payloads.updated_at = now()` });
    if (written?.changed) changed += 1;
  }
  return { written: payloads.length, changed };
}

/** HRmax và mốc vùng đang lưu trong `source_hr_profiles` của người đó; chưa có dòng thì `null`. */
async function readHrProfileFields(
  tx: UserTransaction,
  owner: { userId: string; source: DataSource },
): Promise<HrProfileScoringFields | null> {
  const [row] = await tx
    .select({
      hrMaxUsedBpm: sourceHrProfiles.hrMaxUsedBpm,
      zone1FloorBpm: sourceHrProfiles.zone1FloorBpm,
      zone2FloorBpm: sourceHrProfiles.zone2FloorBpm,
      zone3FloorBpm: sourceHrProfiles.zone3FloorBpm,
      zone4FloorBpm: sourceHrProfiles.zone4FloorBpm,
      zone5FloorBpm: sourceHrProfiles.zone5FloorBpm,
    })
    .from(sourceHrProfiles)
    .where(and(eq(sourceHrProfiles.userId, owner.userId), eq(sourceHrProfiles.source, owner.source)));
  return row ?? null;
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

/** Xong một khúc, còn khúc sau: dòng vẫn `running`, làm mới `updated_at` để không bị coi là bị bỏ rơi. */
async function touchRun(tx: UserTransaction, runId: string): Promise<void> {
  await tx.update(syncRuns).set({ updatedAt: sql`now()` }).where(eq(syncRuns.id, runId));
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
 *
 * Ngày sinh lý có dữ liệu đổi (so chuẩn hoá của bản thô trước và sau lần ghi, cộng dòng bị xoá) được
 * xếp thành một job `recompute-scores` ngay trong transaction ghi dữ liệu: dữ liệu commit thì job có,
 * transaction huỷ (kể cả khi xếp job lỗi) thì không có cả hai và lần đồng bộ sau phát hiện lại.
 */
export async function syncUser(
  db: Database,
  queue: SyncJobQueue | undefined,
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
    const knownActivityDetailIds = await withUserContext(db, context, (tx) =>
      readKnownActivityDetailIds(
        tx,
        { userId: input.userId, source: input.source, from: input.from, to: input.to },
        { refreshFrom: activityDetailRefreshFrom(deps.now ?? new Date()) },
      ),
    );
    let activityDetailsSkipped = 0;
    const payloads = await source.fetchWindow(
      { apiKey: stored.apiKey, previouslyActive: stored.status === "active" },
      { from: input.from, to: input.to },
      {
        knownActivityDetailIds,
        onActivityDetailSkipped: ({ activityId, errorCode }) => {
          activityDetailsSkipped += 1;
          console.warn(
            `[worker] sync-user: run ${runId} bỏ qua chi tiết buổi tập ${activityId} (${errorCode}), sẽ kéo lại ở lần đồng bộ sau`,
          );
        },
      },
    );

    const written = await withUserContext(db, context, async (tx) => {
      const owner = { userId: input.userId, source: input.source };
      const scope: UserSourceRange = { ...owner, from: input.from, to: input.to };
      const previous = await readRawPayloads(tx, scope);
      const raw = await upsertRawPayloads(tx, owner, payloads);
      const replaced = await replaceNormalizedRange(tx, scope);
      // Hồ sơ nhịp tim không theo ngày: upsert từ bản thô `heart-rate-zones` mới nhất trong cùng transaction.
      // HRmax hay mốc vùng đổi thì Strain, tải của các ngày cũ đổi theo: tính lại 28 ngày gần nhất.
      const previousHrProfile = await readHrProfileFields(tx, owner);
      const hrProfile = await replaceHrProfile(tx, owner);
      const profileChanged = hrProfileChanged(previousHrProfile, hrProfile);
      const changedDays = changedPhysiologicalDays({
        before: normalizeRows(scope, previous),
        after: replaced.data,
        removed: replaced.removed,
        through: vietnamDateOf(deps.now ?? new Date()),
      });
      const recomputeDays = mergeDays(
        input.chunk ? daysThrough(changedDays, input.chunk.through) : changedDays,
        profileChanged ? recentDays(vietnamDateOf(deps.now ?? new Date())) : [],
      );
      const recomputeJobId =
        queue && recomputeDays.length > 0
          ? await sendRecomputeScores(
              queue,
              { userId: input.userId, dates: recomputeDays },
              { runId, ...(input.chunk ? { part: `${input.from}:${randomUUID()}` } : {}), db: transactionExecutor(tx) },
            )
          : null;
      if (input.chunk && !input.chunk.last) await touchRun(tx, runId);
      else await finishRun(tx, runId, null);
      const counts: SyncUserCounts = {
        rawPayloads: raw.written,
        rawPayloadsChanged: raw.changed,
        activityDetailsSkipped,
        ...replaced.counts,
        sourceHrProfiles: hrProfile ? 1 : 0,
      };
      return { counts, changedDays, hrProfileChanged: profileChanged, recomputeDays, recomputeJobId };
    });
    return { runId, status: "succeeded", ...written };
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
