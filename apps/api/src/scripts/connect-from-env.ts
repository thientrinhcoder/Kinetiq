// Lệnh dev: lưu key Garmin Personal API từ biến môi trường cho một người dùng rồi kiểm tra kết nối.
// Chạy: GARMIN_PERSONAL_API_KEY_OWNER=… pnpm --filter @kinetiq/api sources:connect-from-env -- --email <email>
// Key chỉ đọc từ `GARMIN_PERSONAL_API_KEY_OWNER`, không bao giờ nhận qua tham số dòng lệnh (lộ trong
// lịch sử shell và danh sách tiến trình) và không bao giờ in ra. Base URL theo
// `GARMIN_PERSONAL_API_BASE_URL` (mặc định Garmin thật). Ghi bằng ngữ cảnh RLS của chính người đó.
// Thoát 0 khi kiểm tra đạt; 1 khi key bị từ chối, lỗi nguồn hay lỗi khác; 2 khi sai tham số hoặc thiếu biến.
import { pathToFileURL } from "node:url";
import { GarminConnectRequestSchema, type ConnectionCheckResult } from "@kinetiq/contracts";
import { createDatabase, user, USER_ROLES, withUserContext, type UserRole } from "@kinetiq/db";
import { createDefaultRegistry, GARMIN_BASE_URL_ENV } from "@kinetiq/sources";
import { eq } from "drizzle-orm";
import { loadEncryptionKeyForApi } from "../sources/encryption-key.js";
import { SourceConnectionService } from "../sources/source-connection.service.js";

export const API_KEY_ENV = "GARMIN_PERSONAL_API_KEY_OWNER";
const USAGE = `Cách dùng: ${API_KEY_ENV}=<key> pnpm --filter @kinetiq/api sources:connect-from-env -- --email <email>`;

export class UsageError extends Error {}

export interface ConnectFromEnvArgs {
  email: string;
}

/** Chỉ nhận `--email`; mọi tham số khác (kể cả `--key`, `--api-key`) bị từ chối, không lặp lại giá trị. */
export function parseArgs(argv: readonly string[]): ConnectFromEnvArgs {
  let email: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    if (arg === "--") continue;
    if (arg === "--email" || arg.startsWith("--email=")) {
      const value = arg === "--email" ? argv[(i += 1)] : arg.slice("--email=".length);
      if (!value || value.startsWith("--")) throw new UsageError("--email cần địa chỉ email");
      email = value.trim().toLowerCase();
      continue;
    }
    if (/key/i.test(arg)) {
      throw new UsageError(`Không nhận key qua tham số dòng lệnh; đặt key trong biến ${API_KEY_ENV}.`);
    }
    throw new UsageError(`Tham số lạ: ${arg.startsWith("--") ? arg.split("=")[0] : "(giá trị không tên)"}`);
  }
  if (!email) throw new UsageError("Thiếu --email");
  return { email };
}

/** Key từ môi trường, kiểm hình thức như `PUT /api/sources/garmin`; lời lỗi không chứa key. */
export function readApiKeyFromEnv(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env[API_KEY_ENV];
  if (!raw?.trim()) throw new UsageError(`Thiếu biến ${API_KEY_ENV}`);
  const parsed = GarminConnectRequestSchema.safeParse({ apiKey: raw });
  if (!parsed.success) {
    throw new UsageError(`${API_KEY_ENV} không hợp lệ: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
  }
  return parsed.data.apiKey;
}

/** Nơi adapter gọi tới, để người chạy biết đang dùng Garmin thật hay máy chủ giả lập. */
export function describeTarget(env: NodeJS.ProcessEnv = process.env): string {
  const baseUrl = env[GARMIN_BASE_URL_ENV]?.trim();
  return baseUrl ? baseUrl : "Garmin thật (mặc định)";
}

/** Dòng kết quả rút gọn; không bao giờ có key hay token. */
export function formatResult(email: string, result: ConnectionCheckResult): string {
  const parts = [
    `email=${email}`,
    `ok=${String(result.ok)}`,
    `errorCode=${result.errorCode ?? "null"}`,
    `status=${result.connection.status}`,
  ];
  if (result.retryAfterSec !== null) parts.push(`retryAfterSec=${String(result.retryAfterSec)}`);
  return parts.join(" ") + (result.message ? `\n${result.message}` : "");
}

async function main(argv: readonly string[]): Promise<number> {
  const args = parseArgs(argv);
  const apiKey = readApiKeyFromEnv();
  const encryptionKey = loadEncryptionKeyForApi();
  const databaseUrl = process.env.KINETIQ_DATABASE_URL?.trim();
  if (!databaseUrl) throw new UsageError("Thiếu biến KINETIQ_DATABASE_URL (role kinetiq_app)");

  const conn = createDatabase(databaseUrl);
  try {
    const [owner] = await conn.db
      .select({ id: user.id, role: user.role })
      .from(user)
      .where(eq(user.email, args.email))
      .limit(1);
    if (!owner) throw new Error(`Không có người dùng ${args.email}`);
    const role = owner.role as UserRole;
    if (!USER_ROLES.includes(role)) throw new Error(`Vai trò của ${args.email} không hợp lệ`);

    const service = new SourceConnectionService({
      runAsUser: (who, fn) => withUserContext(conn.db, { userId: who.id, role }, fn),
      registry: createDefaultRegistry(process.env),
      encryptionKey,
    });
    console.log(`Đang lưu key mã hoá cho ${args.email} và kiểm tra với ${describeTarget()}…`);
    const result = await service.connect({ id: owner.id, role }, "garmin", apiKey);
    console.log(formatResult(args.email, result));
    return result.ok ? 0 : 1;
  } finally {
    await conn.pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      const message = error instanceof Error ? error.message : "sources:connect-from-env thất bại";
      console.error(error instanceof UsageError ? `${message}\n${USAGE}` : message);
      process.exitCode = error instanceof UsageError ? 2 : 1;
    },
  );
}
