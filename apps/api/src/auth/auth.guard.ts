import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Database } from "@kinetiq/db";
import { fromNodeHeaders } from "better-auth/node";
import { AuthApiException } from "../common/auth-api-exception.js";
import type { Auth } from "./auth.js";
import {
  ALLOW_PASSKEY_REQUIRED,
  ALLOW_PASSWORD_CHANGE_REQUIRED,
  IS_PUBLIC,
  type AuthenticatedRequest,
} from "./auth-decorators.js";
import { AUTH, DATABASE } from "./auth.module.js";
import { needsPasskey, readSignInMethods } from "./sign-in-methods.js";

/**
 * Guard toàn cục: nhận cookie phiên `kinetiq.session_token` hoặc `Authorization: Bearer <token>`
 * (token đã ký ở header `set-auth-token`). Không có phiên thì `401 UNAUTHENTICATED`; đang dùng mật khẩu
 * tạm thì `403 PASSWORD_CHANGE_REQUIRED` trừ route có `@AllowPasswordChangeRequired()`; thành viên không mật
 * khẩu chưa có passkey thì `403 PASSKEY_REQUIRED` trừ route có `@AllowPasskeyRequired()` (quy tắc 7).
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(DATABASE) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const session = await this.auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    if (!session) throw new AuthApiException("UNAUTHENTICATED");
    request.authSession = session;
    if (session.user.mustChangePassword && !this.reflector.getAllAndOverride<boolean>(ALLOW_PASSWORD_CHANGE_REQUIRED, targets)) {
      throw new AuthApiException("PASSWORD_CHANGE_REQUIRED");
    }
    if (
      session.user.role !== "admin" &&
      !this.reflector.getAllAndOverride<boolean>(ALLOW_PASSKEY_REQUIRED, targets) &&
      needsPasskey(session.user.role, await readSignInMethods(this.db, session.user.id))
    ) {
      throw new AuthApiException("PASSKEY_REQUIRED");
    }
    return true;
  }
}
