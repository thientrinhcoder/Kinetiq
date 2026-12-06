import { loginThrottle, user, type Database } from "@kinetiq/db";
import { sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

/** Quy tắc 5: 5 lần sai trong cửa sổ 15 phút thì khoá 15 phút. */
export const MAX_FAILED_SIGN_INS = 5;
export const FAILED_SIGN_IN_WINDOW_MINUTES = 15;
export const LOCK_MINUTES = 15;

/** Kết quả sau một lần sai: còn bao nhiêu lần thử, hoặc đang khoá bao lâu (giây, theo đồng hồ Postgres). */
export type FailedSignInOutcome =
  | { locked: false; attemptsRemaining: number }
  | { locked: true; retryAfterSeconds: number };

/** Khoá tài khoản (hoặc email lạ) còn hiệu lực. */
export interface ActiveLock {
  retryAfterSeconds: number;
}

/** Khoá tra cứu bộ đếm: cùng cách chuẩn hoá cho tài khoản thật và email lạ. */
export function normalizeSignInEmail(email: string): string {
  return email.trim().toLowerCase();
}

interface CounterColumns {
  count: PgColumn;
  windowStart: PgColumn;
  lockedUntil: PgColumn;
}

const window = sql.raw(`interval '${FAILED_SIGN_IN_WINDOW_MINUTES} minutes'`);
const lockFor = sql.raw(`interval '${LOCK_MINUTES} minutes'`);

/**
 * Biểu thức SET cho một lần sai, tính hoàn toàn từ giá trị cũ của dòng trong một câu UPDATE.
 * Postgres khoá dòng khi cập nhật và tính lại trên bản mới nhất, nên hai lần sai song song cùng email
 * được đếm đủ, không mất lần nào.
 * - Đang khoá: giữ nguyên (chỉ xảy ra khi tranh chấp với lần sai vừa gây khoá).
 * - Chưa có cửa sổ, cửa sổ đã quá 15 phút, hoặc vừa hết khoá: bắt đầu cửa sổ mới với 1 lần sai.
 * - Còn lại: cộng 1; chạm 5 thì khoá tới now() + 15 phút.
 */
function nextFailureState(c: CounterColumns): { count: SQL; windowStart: SQL; lockedUntil: SQL } {
  const lockActive = sql`(${c.lockedUntil} is not null and ${c.lockedUntil} > now())`;
  const freshWindow = sql`(${c.windowStart} is null or ${c.windowStart} <= now() - ${window} or ${c.lockedUntil} is not null)`;
  return {
    count: sql`case when ${lockActive} then ${c.count} when ${freshWindow} then 1 else ${c.count} + 1 end`,
    windowStart: sql`case when ${lockActive} then ${c.windowStart} when ${freshWindow} then now() else ${c.windowStart} end`,
    lockedUntil: sql`case when ${lockActive} then ${c.lockedUntil} when not ${freshWindow} and ${c.count} + 1 >= ${MAX_FAILED_SIGN_INS} then now() + ${lockFor} else null end`,
  };
}

const retryAfterSql = (lockedUntil: PgColumn) =>
  sql<number | null>`case when ${lockedUntil} > now() then ceil(extract(epoch from ${lockedUntil} - now()))::int end`;

interface CounterRow extends Record<string, unknown> {
  count: number;
  retry_after: number | null;
}

function toOutcome(row: CounterRow): FailedSignInOutcome {
  if (row.retry_after !== null && row.retry_after > 0) {
    return { locked: true, retryAfterSeconds: row.retry_after };
  }
  return { locked: false, attemptsRemaining: Math.max(0, MAX_FAILED_SIGN_INS - row.count) };
}

const userCounters: CounterColumns = {
  count: user.failedLoginCount,
  windowStart: user.failedLoginWindowStart,
  lockedUntil: user.lockedUntil,
};
const throttleCounters: CounterColumns = {
  count: loginThrottle.failedLoginCount,
  windowStart: loginThrottle.failedLoginWindowStart,
  lockedUntil: loginThrottle.lockedUntil,
};

/** Khoá còn hiệu lực của email (tài khoản thật hoặc email lạ); `undefined` khi không khoá. */
export async function findActiveLock(db: Database, rawEmail: string): Promise<ActiveLock | undefined> {
  const email = normalizeSignInEmail(rawEmail);
  const result = await db.execute<{ retry_after: number }>(sql`
    select ${retryAfterSql(user.lockedUntil)} as retry_after from ${user}
      where ${user.email} = ${email} and ${user.lockedUntil} > now()
    union all
    select ${retryAfterSql(loginThrottle.lockedUntil)} from ${loginThrottle}
      where ${loginThrottle.email} = ${email} and ${loginThrottle.lockedUntil} > now()
    limit 1`);
  const row = result.rows[0];
  return row && row.retry_after > 0 ? { retryAfterSeconds: row.retry_after } : undefined;
}

/**
 * Ghi một lần sai mật khẩu bằng một câu SQL nguyên tử. Email có tài khoản thì đếm trên `user`;
 * email lạ thì đếm trên `login_throttle` theo cùng quy tắc, để phản hồi không lộ email có tồn tại.
 */
export async function recordFailedSignIn(db: Database, rawEmail: string): Promise<FailedSignInOutcome> {
  const email = normalizeSignInEmail(rawEmail);
  const forUser = nextFailureState(userCounters);
  const updated = await db.execute<CounterRow>(sql`
    update ${user} set
      failed_login_count = ${forUser.count},
      failed_login_window_start = ${forUser.windowStart},
      locked_until = ${forUser.lockedUntil}
    where ${user.email} = ${email}
    returning failed_login_count as count, ${retryAfterSql(user.lockedUntil)} as retry_after`);
  const userRow = updated.rows[0];
  if (userRow) return toOutcome(userRow);

  const forEmail = nextFailureState(throttleCounters);
  const upserted = await db.execute<CounterRow>(sql`
    insert into ${loginThrottle} (email, failed_login_count, failed_login_window_start, locked_until)
      values (${email}, 1, now(), null)
    on conflict (email) do update set
      failed_login_count = ${forEmail.count},
      failed_login_window_start = ${forEmail.windowStart},
      locked_until = ${forEmail.lockedUntil}
    returning failed_login_count as count, ${retryAfterSql(loginThrottle.lockedUntil)} as retry_after`);
  // Dọn dòng của email lạ đã hết cửa sổ và hết khoá; không ảnh hưởng kết quả lần này.
  await db.execute(sql`
    delete from ${loginThrottle}
    where ${loginThrottle.email} <> ${email}
      and ${loginThrottle.failedLoginWindowStart} <= now() - ${window}
      and (${loginThrottle.lockedUntil} is null or ${loginThrottle.lockedUntil} <= now())`);
  const row = upserted.rows[0];
  if (!row) throw new Error("Không ghi được lần đăng nhập sai");
  return toOutcome(row);
}

/** Đăng nhập thành công hoặc Admin đặt lại mật khẩu: xoá bộ đếm và khoá của tài khoản. */
export function resetFailedSignInsSql(userId: string): SQL {
  return sql`
    update ${user} set failed_login_count = 0, failed_login_window_start = null, locked_until = null
    where ${user.id} = ${userId}
      and (${user.failedLoginCount} <> 0 or ${user.failedLoginWindowStart} is not null or ${user.lockedUntil} is not null)`;
}

export async function resetFailedSignIns(db: Database, userId: string): Promise<void> {
  await db.execute(resetFailedSignInsSql(userId));
}
