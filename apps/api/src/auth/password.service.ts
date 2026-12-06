import { randomUUID } from "node:crypto";
import { Inject, Injectable } from "@nestjs/common";
import { account, session, user, type Database } from "@kinetiq/db";
import { and, eq, ne } from "drizzle-orm";
import { AuthApiException } from "../common/auth-api-exception.js";
import type { Auth } from "./auth.js";
import { AUTH, DATABASE } from "./auth.module.js";
import { resetFailedSignInsSql } from "./sign-in-lockout.js";

/** providerId của tài khoản mật khẩu trong bảng `account` của Better Auth. */
const CREDENTIAL_PROVIDER = "credential";

/** Đổi mật khẩu của chính mình và Admin đặt mật khẩu tạm; mật khẩu băm bằng cấu hình của Better Auth. */
@Injectable()
export class PasswordService {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  /**
   * Quy tắc 9: kiểm mật khẩu hiện tại, đặt mật khẩu mới, thu hồi mọi phiên khác (giữ phiên hiện tại),
   * xoá `mustChangePassword`. Mật khẩu mới đã được kiểm độ mạnh ở tầng nhận request.
   */
  async changeOwnPassword(input: {
    userId: string;
    currentSessionId: string;
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    const context = await this.auth.$context;
    const [credential] = await this.db
      .select({ password: account.password })
      .from(account)
      .where(and(eq(account.userId, input.userId), eq(account.providerId, CREDENTIAL_PROVIDER)))
      .limit(1);
    const matches =
      credential?.password != null &&
      (await context.password.verify({ hash: credential.password, password: input.currentPassword }));
    if (!matches) throw new AuthApiException("WRONG_CURRENT_PASSWORD");

    const hash = await context.password.hash(input.newPassword);
    await this.db.transaction(async (tx) => {
      await tx
        .update(account)
        .set({ password: hash, updatedAt: new Date() })
        .where(and(eq(account.userId, input.userId), eq(account.providerId, CREDENTIAL_PROVIDER)));
      await tx.update(user).set({ mustChangePassword: false, updatedAt: new Date() }).where(eq(user.id, input.userId));
      await tx.delete(session).where(and(eq(session.userId, input.userId), ne(session.id, input.currentSessionId)));
    });
  }

  /**
   * Quy tắc 8: Admin đặt mật khẩu tạm cho thành viên chọn theo email. Bật `mustChangePassword`, thu hồi
   * mọi phiên của người đó và đặt lại bộ đếm sai mật khẩu (mở khoá) để họ đăng nhập được ngay.
   */
  async adminResetPassword(input: { adminUserId: string; email: string; temporaryPassword: string }): Promise<void> {
    const email = input.email.trim().toLowerCase();
    const [target] = await this.db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    if (!target) throw new AuthApiException("MEMBER_NOT_FOUND");
    if (target.id === input.adminUserId) throw new AuthApiException("CANNOT_RESET_OWN_PASSWORD");

    const context = await this.auth.$context;
    const hash = await context.password.hash(input.temporaryPassword);
    const now = new Date();
    await this.db.transaction(async (tx) => {
      const updated = await tx
        .update(account)
        .set({ password: hash, updatedAt: now })
        .where(and(eq(account.userId, target.id), eq(account.providerId, CREDENTIAL_PROVIDER)))
        .returning({ id: account.id });
      if (updated.length === 0) {
        // Người chỉ có passkey: tạo tài khoản mật khẩu theo đúng dạng Better Auth (accountId = userId).
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: target.id,
          providerId: CREDENTIAL_PROVIDER,
          userId: target.id,
          password: hash,
          createdAt: now,
          updatedAt: now,
        });
      }
      await tx.update(user).set({ mustChangePassword: true, updatedAt: now }).where(eq(user.id, target.id));
      await tx.execute(resetFailedSignInsSql(target.id));
      await tx.delete(session).where(eq(session.userId, target.id));
    });
  }
}
