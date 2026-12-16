import { sql } from "drizzle-orm";
import type { Database } from "./client.js";
import { dataSources, type DataSource } from "./schema/health.js";

/** Một kết nối nguồn cần đồng bộ của một người dùng. */
export interface SyncTarget {
  userId: string;
  source: DataSource;
  /** Giờ đồng bộ và sinh khuyến nghị buổi sáng `HH:MM:SS` (giờ Asia/Saigon); `06:25:00` khi người dùng chưa có cài đặt. */
  morningTime: string;
}

interface SyncTargetRow extends Record<string, unknown> {
  user_id: unknown;
  source: unknown;
  morning_time: unknown;
}

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;

function toSyncTarget(row: SyncTargetRow): SyncTarget {
  const { user_id: userId, source, morning_time: morningTime } = row;
  if (typeof userId !== "string" || !userId) {
    throw new Error("list_sync_targets() trả user_id không hợp lệ");
  }
  if (!dataSources.includes(source as DataSource)) {
    throw new Error(`list_sync_targets() trả nguồn chưa hỗ trợ "${String(source)}"`);
  }
  if (typeof morningTime !== "string" || !TIME_OF_DAY.test(morningTime)) {
    throw new Error(`list_sync_targets() trả morning_time không hợp lệ "${String(morningTime)}"`);
  }
  return { userId, source: source as DataSource, morningTime };
}

/**
 * Danh sách người không bị khoá có kết nối nguồn `active`, kèm giờ tin sáng, cho scheduler. Kết nối
 * `unverified`, `invalid` và `needs_reauth` (key hết hạn, chờ dán lại) không được đồng bộ.
 * Khoá có hạn (`ban_expires`) đã qua thì người đó được đồng bộ lại, dù cờ `banned` chỉ được Better
 * Auth gỡ ở lần đăng nhập kế tiếp.
 *
 * Không cần và không dùng ngữ cảnh người dùng: hàm SQL `list_sync_targets()` chạy `SECURITY DEFINER`
 * dưới role `kinetiq_scheduler`, role chỉ đọc được `user(id, banned, ban_expires)`,
 * `source_connections(user_id, source, status)` và `notification_prefs(user_id, morning_time)`.
 * Kết nối `kinetiq_app` chỉ có quyền EXECUTE hàm, không đọc thêm được bảng cá nhân nào. Lỗi của
 * Postgres (ví dụ chưa chạy migration) được ném lại nguyên vẹn.
 */
export async function listSyncTargets(db: Database): Promise<SyncTarget[]> {
  const result = await db.execute<SyncTargetRow>(
    sql`select user_id, source, morning_time from list_sync_targets()`,
  );
  return result.rows.map(toSyncTarget);
}
