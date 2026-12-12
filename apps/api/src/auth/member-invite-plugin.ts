import { AcceptInviteResponseSchema, type AcceptInviteResponse } from "@kinetiq/contracts";
import type { Database } from "@kinetiq/db";
import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint, createAuthMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { consumeInvite } from "../invites/member-invites.js";
import { authApiError } from "./sign-in-errors.js";
import { readSignInMethods } from "./sign-in-methods.js";

/** Xoá passkey; thành viên không được xoá passkey cuối cùng (quy tắc 7). */
export const DELETE_PASSKEY_PATH = "/passkey/delete-passkey";

/** Đường nhận link mời, tương đối với basePath `/api/auth`. */
export const ACCEPT_INVITE_PATH = "/invite/accept";

/**
 * Plugin Better Auth thêm `POST /api/auth/invite/accept` (quy tắc 8): dùng link mời rồi mở phiên như đăng
 * nhập, nên cookie phiên và header `set-auth-token` của plugin bearer đi theo đường chuẩn của Better Auth.
 * Thân nhận chuỗi bất kỳ; mã sai định dạng cũng trả `410 INVITE_INVALID` như mã hết hạn để không lộ gì.
 */
export function memberInvitePlugin(db: Database) {
  return {
    id: "kinetiq-member-invite",
    endpoints: {
      acceptInvite: createAuthEndpoint(
        ACCEPT_INVITE_PATH,
        { method: "POST", body: z.object({ token: z.string().max(256) }) },
        async (ctx) => {
          const userId = await consumeInvite(db, ctx.body.token);
          const user = userId ? await ctx.context.internalAdapter.findUserById(userId) : null;
          if (!user) throw authApiError("INVITE_INVALID");
          const session = await ctx.context.internalAdapter.createSession(user.id);
          await setSessionCookie(ctx, { session, user });
          const body: AcceptInviteResponse = AcceptInviteResponseSchema.parse({ user: { id: user.id, name: user.name } });
          return ctx.json(body);
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}

/** Đọc phiên từ header của request (cookie hoặc `Authorization: Bearer`), như `auth.api.getSession`. */
export type SessionReader = (headers: Headers) => Promise<{ user: { id: string; role?: string | null } } | null>;

/**
 * Quy tắc 7: thành viên không mật khẩu phải giữ ít nhất một passkey để còn đăng nhập được. Phiên đọc qua
 * `readSession` (tức `auth.api.getSession`) chứ không qua `getSessionFromCtx`: header Bearer mà plugin
 * `bearer` đổi thành cookie chưa có trong ngữ cảnh của các hook `before` khác.
 */
export function lastPasskeyGuardPlugin(db: Database, readSession: SessionReader) {
  return {
    id: "kinetiq-last-passkey-guard",
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === DELETE_PASSKEY_PATH,
          handler: createAuthMiddleware(async (ctx) => {
            const current = ctx.headers ? await readSession(ctx.headers) : null;
            if (!current || current.user.role === "admin") return;
            const methods = await readSignInMethods(db, current.user.id);
            if (!methods.hasPassword && methods.passkeyCount <= 1) throw authApiError("LAST_PASSKEY");
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
