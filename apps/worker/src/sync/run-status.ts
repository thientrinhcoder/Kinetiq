// Dọn dòng `sync_runs` bị bỏ rơi khi tiến trình worker chết giữa chừng (job hết hạn, pg-boss thử lại
// bằng dòng khác hoặc bỏ cuộc sau hết lượt). Mọi lệnh qua `withUserContext` của chính người đó.
import { syncRuns, withUserContext, type DataSource, type Database } from "@kinetiq/db";
import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { QUEUE_OPTIONS, QUEUES } from "../queues.js";

const WORKER_ROLE = "member" as const;

export interface RunOwner {
  userId: string;
  source: DataSource;
}

/**
 * Dòng `queued`/`running` không được cập nhật quá hai lần thời hạn job `sync-user` (2 × 900 giây) thì
 * không còn job nào đang giữ nó: pg-boss đã coi lần chạy đó là treo và thử lại hoặc bỏ cuộc. Mỗi lần
 * thử lại của cùng dòng (theo `runId`) đều làm mới `updated_at`.
 */
export const STALE_RUN_AFTER_SEC = 2 * (QUEUE_OPTIONS[QUEUES.syncUser].expireInSeconds ?? 900);

export const MESSAGE_RUN_INTERRUPTED =
  "Lần đồng bộ bị gián đoạn (worker dừng giữa chừng) nên không hoàn tất. Dữ liệu sẽ được kéo lại ở mốc đồng bộ kế tiếp.";

/**
 * Đánh dấu `failed` các dòng `queued`/`running` bị bỏ rơi của một người với một nguồn (xem
 * `STALE_RUN_AFTER_SEC`), trừ `keepRunId` là dòng job hiện tại sắp dùng. Gọi đầu mỗi job `sync-user`
 * của người đó, nên dòng kẹt được đóng chậm nhất ở mốc đồng bộ kế tiếp. Job thủ công đến muộn hơn vẫn
 * mở lại được dòng của nó (`syncUser` nhận mọi dòng chưa `succeeded`). Trả số dòng đã đóng.
 */
export async function failStaleRuns(db: Database, owner: RunOwner, keepRunId?: string): Promise<number> {
  const rows = await withUserContext(db, { userId: owner.userId, role: WORKER_ROLE }, (tx) =>
    tx
      .update(syncRuns)
      .set({ status: "failed", finishedAt: sql`now()`, errorMessage: MESSAGE_RUN_INTERRUPTED, updatedAt: sql`now()` })
      .where(
        and(
          eq(syncRuns.userId, owner.userId),
          eq(syncRuns.source, owner.source),
          inArray(syncRuns.status, ["queued", "running"]),
          lt(syncRuns.updatedAt, sql`now() - make_interval(secs => ${STALE_RUN_AFTER_SEC})`),
          ...(keepRunId ? [ne(syncRuns.id, keepRunId)] : []),
        ),
      )
      .returning({ id: syncRuns.id }),
  );
  return rows.length;
}
