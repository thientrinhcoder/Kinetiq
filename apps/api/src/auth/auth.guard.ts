import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { fromNodeHeaders } from "better-auth/node";
import { AuthApiException } from "../common/auth-api-exception.js";
import type { Auth } from "./auth.js";
import { ALLOW_PASSWORD_CHANGE_REQUIRED, IS_PUBLIC, type AuthenticatedRequest } from "./auth-decorators.js";
import { AUTH } from "./auth.module.js";

/**
 * Guard toàn cục: nhận cookie phiên `kinetiq.session_token` hoặc `Authorization: Bearer <token>`
 * (token đã ký ở header `set-auth-token`). Không có phiên thì `401 UNAUTHENTICATED`; đang dùng mật khẩu
 * tạm thì `403 PASSWORD_CHANGE_REQUIRED` trừ route có `@AllowPasswordChangeRequired()`.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(Reflector) private readonly reflector: Reflector,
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
    return true;
  }
}
