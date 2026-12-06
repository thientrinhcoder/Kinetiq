// Chuẩn bị Postgres dev cho luồng hiện tại, chạy lại bao nhiêu lần cũng được:
// 1. tạo (hoặc đặt lại mật khẩu) role kinetiq_owner và kinetiq_app;
// 2. tạo database lấy tên từ KINETIQ_DATABASE_OWNER_URL, chủ sở hữu kinetiq_owner;
// 3. cấp quyền DML cho kinetiq_app trong database đó (sql/grant-app-privileges.sql).
// Chạy: pnpm --filter @kinetiq/db db:setup (đọc `.env` ở gốc repo).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import pg from "pg";

const DATABASE_NAME = /^[a-z_][a-z0-9_]{0,62}$/;

/** Hai role của Kinetiq; không role nào vượt được RLS. */
const ROLES = [
  {
    name: "kinetiq_owner",
    passwordEnv: "KINETIQ_OWNER_PASSWORD",
    attributes: "LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
  },
  {
    name: "kinetiq_app",
    passwordEnv: "KINETIQ_APP_PASSWORD",
    attributes: "LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
  },
] as const;

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Thiếu ${key} (xem .env.example ở gốc repo)`);
  return value;
}

/** Tên database đích lấy từ đường dẫn của chuỗi kết nối kinetiq_owner. */
export function targetDatabaseName(ownerUrl: string): string {
  const name = decodeURIComponent(new URL(ownerUrl).pathname.replace(/^\//, ""));
  if (!DATABASE_NAME.test(name)) {
    throw new Error(`Tên database không hợp lệ: "${name}" (chỉ chữ thường, số, gạch dưới)`);
  }
  return name;
}

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Chạy một câu DDL dựng sẵn ở phía Postgres bằng format(%I, %L) để trích dẫn an toàn. */
async function executeFormatted(client: pg.Client, template: string, args: string[]): Promise<void> {
  const placeholders = args.map((_, i) => `$${i + 1}::text`).join(", ");
  const { rows } = await client.query<{ statement: string }>(
    `select format('${template}', ${placeholders}) as statement`,
    args,
  );
  await client.query(rows[0]!.statement);
}

export async function setupDatabase(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const adminUrl = required(env, "KINETIQ_DATABASE_ADMIN_URL");
  const name = targetDatabaseName(required(env, "KINETIQ_DATABASE_OWNER_URL"));
  const passwords = ROLES.map((role) => required(env, role.passwordEnv));

  await withClient(adminUrl, async (server) => {
    for (const [i, role] of ROLES.entries()) {
      const exists = await server.query("select 1 from pg_roles where rolname = $1", [role.name]);
      const verb = exists.rowCount === 0 ? "CREATE" : "ALTER";
      await executeFormatted(server, `${verb} ROLE %I ${role.attributes} PASSWORD %L`, [
        role.name,
        passwords[i]!,
      ]);
      console.log(`${verb === "CREATE" ? "Đã tạo" : "Đã cập nhật"} role ${role.name}`);
    }
    const found = await server.query("select 1 from pg_database where datname = $1", [name]);
    if (found.rowCount === 0) {
      await executeFormatted(server, "CREATE DATABASE %I OWNER kinetiq_owner", [name]);
      console.log(`Đã tạo database ${name}`);
    } else {
      await executeFormatted(server, "ALTER DATABASE %I OWNER TO kinetiq_owner", [name]);
      console.log(`Database ${name} đã có, giao lại cho kinetiq_owner`);
    }
  });

  const targetUrl = new URL(adminUrl);
  targetUrl.pathname = `/${name}`;
  const grants = readFileSync(new URL("../../sql/grant-app-privileges.sql", import.meta.url), "utf8");
  await withClient(targetUrl.toString(), (target) => target.query(grants));
  console.log(`Đã cấp quyền DML trên ${name} cho kinetiq_app`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await setupDatabase();
}
