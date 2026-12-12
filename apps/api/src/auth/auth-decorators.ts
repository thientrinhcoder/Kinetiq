import { createParamDecorator, SetMetadata, type ExecutionContext } from "@nestjs/common";
import type { Role } from "@kinetiq/contracts";
import type { Request } from "express";
import type { Auth } from "./auth.js";

/** Phiên Better Auth đã xác thực mà `AuthGuard` gắn vào request. */
export type AuthSession = NonNullable<Awaited<ReturnType<Auth["api"]["getSession"]>>>;

export interface AuthenticatedRequest extends Request {
  authSession?: AuthSession;
}

export const IS_PUBLIC = "kinetiq:isPublic";
export const ALLOW_PASSWORD_CHANGE_REQUIRED = "kinetiq:allowPasswordChangeRequired";
export const ALLOW_PASSKEY_REQUIRED = "kinetiq:allowPasskeyRequired";
export const ROLES = "kinetiq:roles";

/** Route không cần đăng nhập. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Route vẫn dùng được khi người dùng phải đổi mật khẩu (`mustChangePassword`). */
export const AllowPasswordChangeRequired = () => SetMetadata(ALLOW_PASSWORD_CHANGE_REQUIRED, true);

/** Route vẫn dùng được khi thành viên chưa tạo passkey (vừa vào bằng link mời). */
export const AllowPasskeyRequired = () => SetMetadata(ALLOW_PASSKEY_REQUIRED, true);

/** Chỉ các vai trò này được gọi; vai trò khác nhận `403 FORBIDDEN`. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

/** Phiên hiện tại; chỉ dùng trên route có `AuthGuard` (mọi route trừ `@Public()`). */
export const CurrentSession = createParamDecorator((_data: unknown, context: ExecutionContext): AuthSession => {
  const session = context.switchToHttp().getRequest<AuthenticatedRequest>().authSession;
  if (!session) throw new Error("CurrentSession dùng trên route không qua AuthGuard");
  return session;
});
