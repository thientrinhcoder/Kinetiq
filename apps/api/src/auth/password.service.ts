import { Inject, Injectable } from "@nestjs/common";
import { account, session, user, type Database } from "@kinetiq/db";
import { and, eq, ne } from "drizzle-orm";
import { AuthApiException } from "../common/auth-api-exception.js";
import type { Auth } from "./auth.js";
import { AUTH, DATABASE } from "./auth.module.js";
import { CREDENTIAL_PROVIDER } from "./sign-in-methods.js";

/** Đổi mật khẩu của chính mình (chỉ Admin và tài khoản cũ có mật khẩu); băm bằng cấu hình của Better Auth. */
@Injectable()
export class PasswordService {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  /**
   * Quy tắc 10: kiểm mật khẩu hiện tại, đặt mật khẩu mới, thu hồi mọi phiên khác (giữ phiên hiện tại),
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
}
