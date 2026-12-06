import { passkey } from "@better-auth/passkey";
import type { Database } from "@kinetiq/db";
import { authSchema } from "@kinetiq/db";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, PasswordSchema } from "@kinetiq/contracts";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { admin, bearer } from "better-auth/plugins";
import type { AuthEnv } from "./auth-env.js";
import { findActiveLock, recordFailedSignIn, resetFailedSignIns } from "./sign-in-lockout.js";
import { accountLockedError, authApiError, invalidCredentialsError } from "./sign-in-errors.js";

/** Đường gốc của Better Auth, nằm dưới tiền tố toàn cục `/api` của Nest. */
export const AUTH_BASE_PATH = "/api/auth";

const DAY_SECONDS = 24 * 60 * 60;

/** Đường đăng nhập bằng mật khẩu (tương đối với basePath); khoá tạm chỉ áp ở đây, passkey không bị chặn. */
export const SIGN_IN_EMAIL_PATH = "/sign-in/email";
/** Đường duy nhất được tạo người dùng: plugin admin (Admin gọi qua HTTP hoặc `seed:admin` gọi phía server). */
export const CREATE_USER_PATH = "/admin/create-user";
/** Trường mật khẩu mới của các đường đặt mật khẩu còn mở; phải đạt quy tắc 4. */
const PASSWORD_FIELD_BY_PATH: Record<string, string> = {
  [CREATE_USER_PATH]: "password",
  "/admin/set-user-password": "newPassword",
};

function bodyField(body: unknown, key: string): unknown {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>)[key] : undefined;
}

/** Cấu hình Better Auth theo docs/auth-account-rules.md. */
export function createAuth(env: AuthEnv, db: Database) {
  return betterAuth({
    appName: "Kinetiq",
    baseURL: env.authUrl,
    basePath: AUTH_BASE_PATH,
    secret: env.secret,
    trustedOrigins: [env.webOrigin],
    database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      // Quy tắc 1: chỉ Admin tạo tài khoản.
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
    },
    // Đổi mật khẩu đi qua `POST /api/me/password` (kiểm mật khẩu hiện tại theo hợp đồng, xoá
    // mustChangePassword); đường của Better Auth bỏ qua cả hai nên tắt.
    disabledPaths: ["/change-password"],
    // Quy tắc 6: phiên 30 ngày, gia hạn tối đa một lần mỗi ngày.
    session: { expiresIn: 30 * DAY_SECONDS, updateAge: DAY_SECONDS },
    user: {
      additionalFields: {
        mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Quy tắc 1: chặn mọi đường tạo người dùng (đăng ký, OAuth, plugin sau này) trừ plugin admin.
          before: async (_user, ctx) => {
            if (ctx?.path !== CREATE_USER_PATH) throw authApiError("FORBIDDEN");
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const passwordField = PASSWORD_FIELD_BY_PATH[ctx.path];
        if (passwordField) {
          const password = bodyField(ctx.body, passwordField);
          if (typeof password === "string" && !PasswordSchema.safeParse(password).success) {
            throw authApiError("WEAK_PASSWORD");
          }
        }
        if (ctx.path !== SIGN_IN_EMAIL_PATH) return;
        const email = bodyField(ctx.body, "email");
        if (typeof email !== "string") return;
        // Quy tắc 5: đang khoá thì từ chối trước khi kiểm mật khẩu, kể cả mật khẩu đúng.
        const lock = await findActiveLock(db, email);
        if (lock) throw accountLockedError(lock.retryAfterSeconds);
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== SIGN_IN_EMAIL_PATH) return;
        const returned = ctx.context.returned;
        if (returned instanceof APIError) {
          const email = bodyField(ctx.body, "email");
          const code = bodyField(returned.body, "code");
          if (code !== "INVALID_EMAIL_OR_PASSWORD" || typeof email !== "string") return;
          // Email lạ cũng được đếm (bảng login_throttle) nên phản hồi giống hệt tài khoản thật.
          const outcome = await recordFailedSignIn(db, email);
          throw outcome.locked
            ? accountLockedError(outcome.retryAfterSeconds)
            : invalidCredentialsError(outcome.attemptsRemaining);
        }
        const userId = ctx.context.newSession?.user.id;
        if (userId) await resetFailedSignIns(db, userId);
      }),
    },
    advanced: {
      cookiePrefix: "kinetiq",
      useSecureCookies: env.secureCookies,
      defaultCookieAttributes: { httpOnly: true, sameSite: "lax" },
    },
    plugins: [
      // Client không có cookie gửi `Authorization: Bearer <token>`; token là bản đã ký nhận ở header
      // `set-auth-token` (token thô trong thân phản hồi không dùng làm bearer được).
      bearer({ requireSignature: true }),
      admin({ defaultRole: "member", adminRoles: ["admin"] }),
      passkey({
        rpID: env.passkeyRpId,
        rpName: "Kinetiq",
        // Trình duyệt chạy WebAuthn ở origin của web (qua rewrite) hoặc gọi thẳng API.
        origin: [env.webOrigin, env.authUrl],
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
