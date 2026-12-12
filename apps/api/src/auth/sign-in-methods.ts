import { account, passkey, type Database } from "@kinetiq/db";
import { sql } from "drizzle-orm";

/** providerId của tài khoản mật khẩu trong bảng `account` của Better Auth. */
export const CREDENTIAL_PROVIDER = "credential";

export interface SignInMethods {
  passkeyCount: number;
  hasPassword: boolean;
}

/** Cách đăng nhập còn lại của một người dùng: số passkey và có mật khẩu hay không, trong một câu truy vấn. */
export async function readSignInMethods(db: Pick<Database, "execute">, userId: string): Promise<SignInMethods> {
  const result = await db.execute<{ passkey_count: number; has_password: boolean }>(sql`
    select
      (select count(*)::int from ${passkey} where ${passkey.userId} = ${userId}) as passkey_count,
      exists(
        select 1 from ${account}
        where ${account.userId} = ${userId} and ${account.providerId} = ${CREDENTIAL_PROVIDER} and ${account.password} is not null
      ) as has_password
  `);
  const row = result.rows[0];
  return { passkeyCount: row?.passkey_count ?? 0, hasPassword: row?.has_password ?? false };
}

/**
 * Thành viên không có mật khẩu và chưa có passkey: vừa vào bằng link mời, chỉ được tạo passkey
 * (docs/auth-account-rules.md, quy tắc 7).
 */
export function needsPasskey(role: string | null | undefined, methods: SignInMethods): boolean {
  return role !== "admin" && !methods.hasPassword && methods.passkeyCount === 0;
}
