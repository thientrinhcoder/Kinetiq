import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { authSchema, loginThrottle } from "./schema/auth.js";
import { healthSchema } from "./schema/health.js";

export const schema = { ...authSchema, loginThrottle, ...healthSchema };
export type Schema = typeof schema;
export type Database = NodePgDatabase<Schema>;
export interface DatabaseConnection {
  db: Database;
  /** Đóng khi tắt tiến trình: `await pool.end()`. */
  pool: pg.Pool;
}

/** Tạo kết nối Drizzle trên pool `pg`. Lúc chạy API, `url` là chuỗi kết nối của role kinetiq_app. */
export function createDatabase(url: string): DatabaseConnection {
  if (!url.trim()) throw new Error("Thiếu chuỗi kết nối cơ sở dữ liệu");
  const pool = new pg.Pool({ connectionString: url });
  return { db: drizzle({ client: pool, schema }), pool };
}
