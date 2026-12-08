import { z } from "zod";

const Url = z.url({ protocol: /^https?$/ }).transform((value) => value.replace(/\/+$/, ""));

const AuthEnvSchema = z.object({
  /** Chuỗi kết nối Postgres của role kinetiq_app. */
  KINETIQ_DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "phải bắt đầu bằng postgres://"),
  /** Khoá ký cookie và mã hoá của Better Auth; sinh bằng `openssl rand -base64 32`. */
  KINETIQ_AUTH_SECRET: z.string().min(32, "cần ít nhất 32 ký tự"),
  /** Địa chỉ gốc của API, ví dụ http://localhost:4111 (Better Auth gắn ở /api/auth). */
  KINETIQ_AUTH_URL: Url,
  /** Tên miền passkey (rpID): `localhost` khi dev, tên miền thật khi chạy HTTPS. */
  KINETIQ_PASSKEY_RP_ID: z.string().min(1),
  /** Origin của web gọi API qua rewrite `/api/*`, ví dụ http://localhost:4211. */
  KINETIQ_WEB_ORIGIN: Url,
});

export interface AuthEnv {
  databaseUrl: string;
  secret: string;
  authUrl: string;
  passkeyRpId: string;
  webOrigin: string;
  /** Cookie `Secure` khi API chạy HTTPS (ngoài dev). */
  secureCookies: boolean;
}

/** Đọc và kiểm biến môi trường của auth; thiếu hoặc sai thì ném lỗi liệt kê đủ biến hỏng. */
export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const parsed = AuthEnvSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Biến môi trường auth không hợp lệ (xem apps/api/.env.example):\n- ${problems.join("\n- ")}`);
  }
  const e = parsed.data;
  return {
    databaseUrl: e.KINETIQ_DATABASE_URL,
    secret: e.KINETIQ_AUTH_SECRET,
    authUrl: e.KINETIQ_AUTH_URL,
    passkeyRpId: e.KINETIQ_PASSKEY_RP_ID,
    webOrigin: e.KINETIQ_WEB_ORIGIN,
    secureCookies: e.KINETIQ_AUTH_URL.startsWith("https://"),
  };
}
