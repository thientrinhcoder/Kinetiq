// Chuẩn bị Postgres dev cho luồng hiện tại, chạy lại bao nhiêu lần cũng được:
// 1. tạo (hoặc đặt lại mật khẩu) role kinetiq_owner và kinetiq_app; tạo role kinetiq_scheduler
//    (NOLOGIN, chủ hàm list_sync_targets) và cấp nó cho kinetiq_owner để migration đổi được chủ hàm;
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

/**
 * Role chủ của hàm hệ thống `list_sync_targets()` (SECURITY DEFINER). Không đăng nhập, không mật
 * khẩu; chỉ được SELECT vài cột do migration cấp. kinetiq_owner là thành viên để migration chuyển chủ
 * hàm sang nó; kinetiq_app tuyệt đối không là thành viên, nếu không thì `set role kinetiq_scheduler`
 * sẽ mở được các cột đó.
 */
const SCHEDULER_ROLE = {
  name: "kinetiq_scheduler",
  attributes: "NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS",
} as const;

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

async function ensureSchedulerRole(server: pg.Client): Promise<void> {
  const { name, attributes } = SCHEDULER_ROLE;
  const exists = await server.query("select 1 from pg_roles where rolname = $1", [name]);
  const created = exists.rowCount === 0;
  // ALTER đưa role có sẵn về đúng thuộc tính và xoá mật khẩu nếu ai đó đã đặt.
  await executeFormatted(
    server,
    created ? `CREATE ROLE %I ${attributes}` : `ALTER ROLE %I ${attributes} PASSWORD NULL`,
    [name],
  );
  // INHERIT FALSE: kinetiq_owner chỉ dùng quyền của role này khi chủ động SET ROLE (đổi chủ hàm).
  const member = await server.query(
    `select 1 from pg_auth_members m
       join pg_roles r on r.oid = m.roleid
       join pg_roles o on o.oid = m.member
     where r.rolname = $1 and o.rolname = 'kinetiq_owner'`,
    [name],
  );
  if (member.rowCount === 0) {
    await executeFormatted(server, "GRANT %I TO kinetiq_owner WITH INHERIT FALSE, SET TRUE", [name]);
  }
  const leaked = await server.query<{ leaked: boolean }>(
    "select pg_has_role('kinetiq_app', $1, 'MEMBER') as leaked",
    [name],
  );
  if (leaked.rows[0]?.leaked) {
    throw new Error(
      `kinetiq_app đang là thành viên của ${name}: thu hồi bằng REVOKE ${name} FROM kinetiq_app (hoặc khỏi role trung gian) rồi chạy lại`,
    );
  }
  console.log(`${created ? "Đã tạo" : "Đã cập nhật"} role ${name} (NOLOGIN, thành viên: kinetiq_owner)`);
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
    await ensureSchedulerRole(server);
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
