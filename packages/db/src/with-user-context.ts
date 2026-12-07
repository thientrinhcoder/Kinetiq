import { sql } from "drizzle-orm";
import type { Database } from "./client.js";

export const USER_ROLES = ["admin", "member"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface UserContext {
  userId: string;
  role: UserRole;
}

/** Transaction Drizzle mà callback của withUserContext nhận; mọi truy vấn bảng cá nhân đi qua nó. */
export type UserTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

function assertUserContext(context: UserContext): void {
  const { userId, role } = context as { userId: unknown; role: unknown };
  if (typeof userId !== "string" || !userId.trim()) {
    throw new Error("withUserContext: thiếu userId");
  }
  if (!USER_ROLES.includes(role as UserRole)) {
    throw new Error(`withUserContext: role không hợp lệ "${String(role)}" (chỉ nhận admin hoặc member)`);
  }
}

/**
 * Chạy `run` trong một transaction mang ngữ cảnh người dùng cho RLS.
 *
 * Hai GUC `app.user_id` và `app.role` đặt bằng `set_config(…, true)` (cấp transaction) có tham số
 * bind, trong một câu lệnh. Postgres tự xoá chúng khi COMMIT hoặc ROLLBACK, nên kết nối trả về pool
 * không mang ngữ cảnh cũ. Lỗi trong `run` huỷ transaction và được ném lại nguyên vẹn.
 *
 * Truy vấn bảng cá nhân bằng `db` gốc thay vì `tx` không có ngữ cảnh: nhận 0 dòng.
 */
export async function withUserContext<T>(
  db: Database,
  context: UserContext,
  run: (tx: UserTransaction) => Promise<T>,
): Promise<T> {
  assertUserContext(context);
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.user_id', ${context.userId}, true), set_config('app.role', ${context.role}, true)`,
    );
    return run(tx);
  });
}
