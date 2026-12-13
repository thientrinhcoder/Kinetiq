import { Inject, Injectable } from "@nestjs/common";
import { USER_ROLES, withUserContext, type Database, type UserRole, type UserTransaction } from "@kinetiq/db";
import type { AuthSession } from "../auth/auth-decorators.js";
import { DATABASE } from "../auth/auth.module.js";

/** Phần của phiên mà ngữ cảnh RLS cần: mã và vai trò người dùng. */
export type UserContextSession = { user: Pick<AuthSession["user"], "id" | "role"> };

/**
 * Cửa duy nhất vào các bảng dữ liệu cá nhân (`healthSchema` của `@kinetiq/db`: `source_connections`,
 * `sync_runs`, `history_backfills`, `raw_payloads`, `daily_metrics`, `sleeps`, `hr_samples`,
 * `activities`, `scores`, `notification_prefs`, `profiles`, `source_hr_profiles`, `lab_results`).
 *
 * Quy ước: controller và service đọc hay ghi bảng cá nhân phải gọi
 * `userContext.run(session, (tx) => …)` với phiên lấy từ `@CurrentSession()` và chỉ truy vấn qua `tx`.
 * `run` mở transaction có `app.user_id` và `app.role` của phiên (`withUserContext`), nên RLS chỉ trả
 * dòng của chính người đó (Admin đọc được mọi dòng, không ghi được dòng người khác). Truy vấn bằng
 * `DATABASE` gốc thì không có ngữ cảnh và nhận 0 dòng. Bảng auth không bật RLS nên không đi qua đây.
 *
 * Phiên được truyền vào thay vì đọc từ request: provider giữ phạm vi singleton, dùng được cả ngoài
 * HTTP (lệnh `isolation:check`).
 */
@Injectable()
export class UserContextService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  run<T>(session: UserContextSession, fn: (tx: UserTransaction) => Promise<T>): Promise<T> {
    return withUserContext(this.db, { userId: session.user.id, role: toUserRole(session.user.role) }, fn);
  }
}

/** Vai trò ngoài `admin`/`member` (kể cả danh sách nhiều vai trò của plugin admin) bị từ chối, không đoán. */
function toUserRole(role: string | null | undefined): UserRole {
  if (USER_ROLES.includes(role as UserRole)) return role as UserRole;
  throw new Error(`UserContextService: vai trò không hợp lệ "${String(role)}"`);
}
