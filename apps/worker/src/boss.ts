import type { UserTransaction } from "@kinetiq/db";
import { sql, type SQLChunk } from "drizzle-orm";
import { PgBoss, type ConstructorOptions, type SendOptions } from "pg-boss";

/** Schema chứa bảng của pg-boss trong database ứng dụng; `kinetiq_owner` tạo bằng `queue:migrate`. */
export const PGBOSS_SCHEMA = "pgboss";

/**
 * Cấu hình mặc định cho tiến trình chạy bằng `kinetiq_app` (chỉ DML):
 * - `migrate: false`, `createSchema: false`: không tạo hay nâng schema (việc của `queue:migrate`),
 *   đồng thời tắt BAM (lệnh DDL nền của pg-boss) vì BAM chỉ chạy khi `migrate` bật;
 * - `reindex: false`: bảo trì không chạy `REINDEX INDEX CONCURRENTLY` (cần quyền chủ bảng);
 * - `cronMonitorIntervalSeconds: 10`: lượt cron 10 giây một lần, job theo lịch trễ tối đa ~10 giây
 *   so với mốc (mặc định 30 giây).
 */
export const APP_BOSS_DEFAULTS = {
  schema: PGBOSS_SCHEMA,
  migrate: false,
  createSchema: false,
  reindex: false,
  cronMonitorIntervalSeconds: 10,
  application_name: "kinetiq-worker",
} as const satisfies ConstructorOptions;

/**
 * Tạo một PgBoss (chưa `start`) trên schema `pgboss`. API (chỉ `send`), worker (`work`, `schedule`)
 * và lệnh `queue:migrate` dùng chung hàm này; `overrides` ghi đè cấu hình mặc định, ví dụ
 * `{ migrate: true, createSchema: true }` cho `queue:migrate` hoặc `{ schedule: false, supervise: false }`
 * cho tiến trình chỉ gửi job.
 */
export function createBoss(connectionString: string, overrides: ConstructorOptions = {}): PgBoss {
  if (!connectionString.trim()) throw new Error("Thiếu chuỗi kết nối cơ sở dữ liệu cho pg-boss");
  return new PgBoss({ ...APP_BOSS_DEFAULTS, ...overrides, connectionString });
}

/** Bộ thực thi SQL mà `send` của pg-boss nhận qua tuỳ chọn `db`. */
export type BossExecutor = NonNullable<SendOptions["db"]>;

/**
 * Cho pg-boss ghi job bằng chính transaction Drizzle đang mở (tuỳ chọn `db` của `send`): job chỉ tồn
 * tại khi transaction commit, và luôn tồn tại nếu dữ liệu đã commit. Câu SQL của pg-boss dùng tham số
 * `$1…$n`; mỗi tham số được bind lại bằng `sql.param`, không nối chuỗi giá trị vào câu lệnh.
 */
export function transactionExecutor(tx: Pick<UserTransaction, "execute">): BossExecutor {
  return {
    async executeSql(text: string, values: unknown[] = []) {
      const chunks: SQLChunk[] = [];
      let last = 0;
      for (const match of text.matchAll(/\$(\d+)/g)) {
        const index = Number(match[1]) - 1;
        if (index < 0 || index >= values.length) {
          throw new Error(`pg-boss gửi câu SQL có tham số $${match[1]} nhưng chỉ có ${values.length} giá trị`);
        }
        chunks.push(sql.raw(text.slice(last, match.index)), sql.param(values[index]));
        last = match.index + match[0].length;
      }
      chunks.push(sql.raw(text.slice(last)));
      const result = await tx.execute(sql.join(chunks));
      return { rows: result.rows };
    },
  };
}
