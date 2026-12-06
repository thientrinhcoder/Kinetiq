import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Role } from "@kinetiq/contracts";
import { AuthApiException } from "../common/auth-api-exception.js";
import { ROLES, type AuthenticatedRequest } from "./auth-decorators.js";

/** Guard toàn cục chạy sau `AuthGuard`: route có `@Roles(...)` mà vai trò không khớp thì `403 FORBIDDEN`. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [context.getHandler(), context.getClass()]);
    if (!roles?.length) return true;
    const role = context.switchToHttp().getRequest<AuthenticatedRequest>().authSession?.user.role;
    if (!roles.includes(role as Role)) throw new AuthApiException("FORBIDDEN");
    return true;
  }
}
