import { passkey } from "@better-auth/passkey";
import type { Database } from "@kinetiq/db";
import { authSchema } from "@kinetiq/db";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@kinetiq/contracts";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, bearer } from "better-auth/plugins";
import type { AuthEnv } from "./auth-env.js";

/** Đường gốc của Better Auth, nằm dưới tiền tố toàn cục `/api` của Nest. */
export const AUTH_BASE_PATH = "/api/auth";

const DAY_SECONDS = 24 * 60 * 60;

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
    // Quy tắc 6: phiên 30 ngày, gia hạn tối đa một lần mỗi ngày.
    session: { expiresIn: 30 * DAY_SECONDS, updateAge: DAY_SECONDS },
    user: {
      additionalFields: {
        mustChangePassword: { type: "boolean", required: false, defaultValue: false, input: false },
      },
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
