// Tạo tài khoản Admin đầu tiên (docs/auth-account-rules.md, quy tắc 2 và 3).
// Chạy: pnpm --filter @kinetiq/api seed:admin, đọc biến từ apps/api/.env hoặc môi trường.
// Từ chối khi đã có tài khoản `admin`. Không bao giờ in mật khẩu.
import { pathToFileURL } from "node:url";
import { PasswordSchema } from "@kinetiq/contracts";
import { createDatabase, user, type Database } from "@kinetiq/db";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { createAuth, type Auth } from "../auth/auth.js";
import { readAuthEnv } from "../auth/auth-env.js";

const SeedAdminEnvSchema = z.object({
  KINETIQ_SEED_ADMIN_EMAIL: z.email("email không hợp lệ"),
  KINETIQ_SEED_ADMIN_NAME: z.string().trim().min(1, "cần tên hiển thị"),
  KINETIQ_SEED_ADMIN_PASSWORD: PasswordSchema,
});

export interface SeedAdminInput {
  email: string;
  name: string;
  password: string;
}

/** Đọc và kiểm biến seed; lỗi chỉ nêu tên biến và lý do, không lặp lại giá trị (nhất là mật khẩu). */
export function readSeedAdminEnv(env: NodeJS.ProcessEnv = process.env): SeedAdminInput {
  const parsed = SeedAdminEnvSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Biến môi trường seed:admin không hợp lệ (xem apps/api/.env.example):\n- ${problems.join("\n- ")}`);
  }
  return {
    email: parsed.data.KINETIQ_SEED_ADMIN_EMAIL.trim().toLowerCase(),
    name: parsed.data.KINETIQ_SEED_ADMIN_NAME.trim(),
    password: parsed.data.KINETIQ_SEED_ADMIN_PASSWORD,
  };
}

export class AdminAlreadyExistsError extends Error {
  constructor() {
    super("Đã có tài khoản admin; seed:admin chỉ tạo Admin đầu tiên. Thêm thành viên qua trang Admin.");
  }
}

/** Khoá tư vấn của Postgres để hai lần seed chạy cùng lúc không tạo hai Admin. */
const SEED_ADMIN_LOCK = sql`select pg_advisory_xact_lock(hashtext('kinetiq:seed-admin'))`;

/** Tạo Admin qua plugin admin của Better Auth; từ chối khi đã có Admin. */
export async function seedAdmin(deps: { auth: Auth; db: Database }, input: SeedAdminInput): Promise<{ id: string; email: string }> {
  return deps.db.transaction(async (tx) => {
    await tx.execute(SEED_ADMIN_LOCK);
    const [existing] = await tx.select({ id: user.id }).from(user).where(eq(user.role, "admin")).limit(1);
    if (existing) throw new AdminAlreadyExistsError();
    const created = await deps.auth.api.createUser({
      body: { email: input.email, name: input.name, password: input.password, role: "admin" },
    });
    return { id: created.user.id, email: created.user.email };
  });
}

async function main(): Promise<void> {
  const input = readSeedAdminEnv();
  const conn = createDatabase(readAuthEnv().databaseUrl);
  try {
    const auth = createAuth(readAuthEnv(), conn.db);
    const admin = await seedAdmin({ auth, db: conn.db }, input);
    console.log(`Đã tạo tài khoản admin ${admin.email} (id ${admin.id}).`);
  } finally {
    await conn.pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "seed:admin thất bại");
    process.exitCode = 1;
  });
}
