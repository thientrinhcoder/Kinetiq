import { HttpStatus, Inject, Injectable, Logger } from "@nestjs/common";
import { SyncStatusSchema, type SyncRequest, type SyncRun, type SyncStatus } from "@kinetiq/contracts";
import { sourceConnections, syncRuns, type UserTransaction } from "@kinetiq/db";
import { and, desc, eq, ne, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { ApiException } from "../common/api-exception.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { computeCooldown, SyncCooldownException, toSyncRun, type Cooldown } from "./sync-cooldown.js";
import { SyncQueueService } from "./sync-queue.service.js";

/**
 * Không gian khoá tư vấn của đồng bộ thủ công: `pg_advisory_xact_lock(SYNC_LOCK_SPACE, hashtext(user_id))`.
 * Hai yêu cầu cùng người xếp hàng ở khoá này, yêu cầu sau thấy dòng của yêu cầu trước và nhận 429.
 */
export const SYNC_LOCK_SPACE = 4901;

/** Trạng thái kết nối được phép đồng bộ; `invalid` (key sai, hết hạn) thì phải nhập lại key trước. */
const SYNCABLE_CONNECTION = new Set(["active", "unverified"]);

type SyncSource = SyncRequest["source"];

const RunIdSchema = z.uuid();

const runColumns = {
  id: syncRuns.id,
  source: syncRuns.source,
  status: syncRuns.status,
  requestedAt: syncRuns.requestedAt,
  finishedAt: syncRuns.finishedAt,
  errorMessage: syncRuns.errorMessage,
};

/**
 * POST /api/sync, GET /api/sync/status, GET /api/sync/:runId. Mọi truy cập `sync_runs` và
 * `source_connections` đi qua `userContext.run` và lọc thêm `user_id` của phiên: Admin đọc được mọi dòng
 * qua RLS, nhưng các route này chỉ trả dữ liệu của chính người gọi.
 */
@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    @Inject(UserContextService) private readonly userContext: UserContextService,
    @Inject(SyncQueueService) private readonly queue: SyncQueueService,
  ) {}

  /**
   * Tạo lần đồng bộ thủ công (`queued`) rồi gửi job ưu tiên cao. Trong một transaction: khoá tư vấn
   * theo người, kiểm kết nối, kiểm giãn cách 5 phút trên `sync_runs`, ghi dòng mới. Gửi job sau khi
   * commit để worker luôn thấy dòng; gửi lỗi thì xoá dòng (không giữ giãn cách cho lần không chạy) và trả 500.
   */
  async requestManual(session: UserContextSession, source: SyncSource): Promise<SyncRun> {
    const userId = session.user.id;
    const row = await this.userContext.run(session, async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(${SYNC_LOCK_SPACE}, hashtext(${userId}))`);
      await assertConnected(tx, userId, source);
      const cooldown = await readCooldown(tx, userId, source);
      if (cooldown.remainingSec > 0) throw new SyncCooldownException(cooldown);
      const [inserted] = await tx
        .insert(syncRuns)
        .values({ userId, source, trigger: "manual", status: "queued" })
        .returning(runColumns);
      if (!inserted) throw new Error("Không ghi được dòng sync_runs");
      return inserted;
    });

    try {
      await this.queue.sendManual({ userId, source, runId: row.id });
    } catch (error) {
      this.logger.error(`Gửi job sync-user cho run ${row.id} lỗi: ${error instanceof Error ? error.message : String(error)}`);
      await this.userContext
        .run(session, (tx) => tx.delete(syncRuns).where(and(eq(syncRuns.id, row.id), eq(syncRuns.userId, userId))))
        .catch((cleanupError: unknown) => this.logger.error(`Không xoá được run ${row.id}: ${String(cleanupError)}`));
      throw new ApiException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        "INTERNAL",
        "Chưa xếp được lần đồng bộ vào hàng đợi, vui lòng thử lại sau ít phút.",
      );
    }
    return toSyncRun(row, computeCooldown({ requestedAt: row.requestedAt, elapsedSec: 0 }));
  }

  /** Lần chạy mới nhất (trừ các khúc nạp lịch sử, có tiến độ riêng trong `historyBackfill`), lần thành công gần nhất và giãn cách hiện tại. */
  async status(session: UserContextSession, source: SyncSource): Promise<SyncStatus> {
    const userId = session.user.id;
    return this.userContext.run(session, async (tx) => {
      const cooldown = await readCooldown(tx, userId, source);
      const [latest] = await tx
        .select(runColumns)
        .from(syncRuns)
        .where(and(eq(syncRuns.userId, userId), eq(syncRuns.source, source), notInArray(syncRuns.trigger, ["backfill", "history"])))
        .orderBy(desc(syncRuns.requestedAt), desc(syncRuns.createdAt))
        .limit(1);
      const [succeeded] = await tx
        .select({ at: sql<Date | null>`max(${syncRuns.finishedAt})`.mapWith(syncRuns.finishedAt) })
        .from(syncRuns)
        .where(
          and(
            eq(syncRuns.userId, userId),
            eq(syncRuns.source, source),
            eq(syncRuns.status, "succeeded"),
            ne(syncRuns.trigger, "history"),
          ),
        );
      return SyncStatusSchema.parse({
        source,
        latestRun: latest ? toSyncRun(latest, cooldown) : null,
        lastSucceededAt: succeeded?.at?.toISOString() ?? null,
        cooldownRemainingSec: cooldown.remainingSec,
        nextAllowedAt: cooldown.nextAllowedAt?.toISOString() ?? null,
      });
    });
  }

  /** Một lần chạy của chính người gọi; mã sai định dạng, không tồn tại hay của người khác đều 404. */
  async getRun(session: UserContextSession, runId: string): Promise<SyncRun> {
    const userId = session.user.id;
    const parsed = RunIdSchema.safeParse(runId);
    if (!parsed.success) throw runNotFound();
    return this.userContext.run(session, async (tx) => {
      const [row] = await tx
        .select(runColumns)
        .from(syncRuns)
        .where(and(eq(syncRuns.id, parsed.data), eq(syncRuns.userId, userId)))
        .limit(1);
      if (!row) throw runNotFound();
      return toSyncRun(row, await readCooldown(tx, userId, row.source));
    });
  }
}

function runNotFound(): ApiException {
  return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy lần đồng bộ này.");
}

/** Chưa có kết nối hoặc kết nối hỏng: 409 `SOURCE_NOT_CONNECTED`, `details.path = "source"`. */
async function assertConnected(tx: UserTransaction, userId: string, source: string): Promise<void> {
  const [conn] = await tx
    .select({ status: sourceConnections.status })
    .from(sourceConnections)
    .where(and(eq(sourceConnections.userId, userId), eq(sourceConnections.source, source)))
    .limit(1);
  if (conn && SYNCABLE_CONNECTION.has(conn.status)) return;
  const message = conn
    ? "Key Garmin không còn dùng được. Vào Tôi › Garmin để nhập lại key rồi đồng bộ."
    : "Bạn chưa kết nối Garmin. Vào Tôi › Garmin để dán key rồi đồng bộ.";
  throw new ApiException(HttpStatus.CONFLICT, "SOURCE_NOT_CONNECTED", message, [{ path: "source", message }]);
}

/** Giãn cách từ lần thủ công gần nhất của người đó với nguồn đó, đo bằng đồng hồ Postgres. */
async function readCooldown(tx: UserTransaction, userId: string, source: string): Promise<Cooldown> {
  const [last] = await tx
    .select({
      requestedAt: syncRuns.requestedAt,
      elapsedSec: sql<number>`extract(epoch from (now() - ${syncRuns.requestedAt}))::float8`,
    })
    .from(syncRuns)
    .where(and(eq(syncRuns.userId, userId), eq(syncRuns.source, source), eq(syncRuns.trigger, "manual")))
    .orderBy(desc(syncRuns.requestedAt))
    .limit(1);
  return computeCooldown(last);
}
