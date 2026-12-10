// Tạo hoặc nâng schema `pgboss` bằng kinetiq_owner, tạo hàng đợi của Kinetiq, rồi cấp cho kinetiq_app
// đúng quyền DML (sql/grant-pgboss-privileges.sql). Chạy lại bao nhiêu lần cũng được; chạy sau
// `pnpm --filter @kinetiq/db migrate` và mỗi lần nâng phiên bản pg-boss.
// Chạy: pnpm --filter @kinetiq/worker queue:migrate (đọc KINETIQ_DATABASE_OWNER_URL ở `.env` gốc repo).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { createBoss, PGBOSS_SCHEMA } from "../boss.js";
import { ensureQueues } from "../queues.js";

const OWNER_ROLE = "kinetiq_owner";
const APP_ROLE = "kinetiq_app";

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

/** Dừng nếu chuỗi kết nối không phải kinetiq_owner: schema do superuser tạo thì kinetiq_owner không cấp quyền được. */
async function assertOwnerRole(url: string): Promise<void> {
  const user = await withClient(url, async (c) => (await c.query<{ u: string }>("select current_user as u")).rows[0]?.u);
  if (user !== OWNER_ROLE) {
    throw new Error(`queue:migrate phải chạy bằng ${OWNER_ROLE}, chuỗi kết nối đang là ${user ?? "?"}`);
  }
}

/** Kiểm sau khi cấp: kinetiq_app dùng được schema, không CREATE được, không sở hữu gì, không có hàm SECURITY DEFINER. */
async function verifyPrivileges(client: pg.Client): Promise<void> {
  const { rows } = await client.query<{
    usage: boolean;
    can_create: boolean;
    schema_owner: string;
    owned_by_app: number;
    definer_functions: number;
    tables_without_dml: number;
  }>(
    `select
       has_schema_privilege($2, $1, 'USAGE') as usage,
       has_schema_privilege($2, $1, 'CREATE') as can_create,
       (select nspowner::regrole::text from pg_namespace where nspname = $1) as schema_owner,
       (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = $1 and c.relowner = $2::regrole) as owned_by_app,
       (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = $1 and p.prosecdef) as definer_functions,
       (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = $1 and c.relkind in ('r', 'p')
            and not has_table_privilege($2, c.oid, 'SELECT, INSERT, UPDATE, DELETE')) as tables_without_dml`,
    [PGBOSS_SCHEMA, APP_ROLE],
  );
  const r = rows[0]!;
  const problems = [
    !r.usage && `${APP_ROLE} không có USAGE trên schema`,
    r.can_create && `${APP_ROLE} có CREATE trên schema`,
    r.schema_owner !== OWNER_ROLE && `chủ schema là ${r.schema_owner}`,
    r.owned_by_app > 0 && `${APP_ROLE} sở hữu ${r.owned_by_app} đối tượng`,
    r.definer_functions > 0 && `${r.definer_functions} hàm SECURITY DEFINER`,
    r.tables_without_dml > 0 && `${r.tables_without_dml} bảng ${APP_ROLE} thiếu quyền DML`,
  ].filter(Boolean);
  if (problems.length > 0) throw new Error(`Quyền trên ${PGBOSS_SCHEMA} sai: ${problems.join("; ")}`);
  console.log(`Quyền: ${APP_ROLE} có USAGE và DML trên mọi bảng, không CREATE, không sở hữu đối tượng nào`);
}

export async function migrateQueue(env: NodeJS.ProcessEnv = process.env): Promise<void> {
  const ownerUrl = env.KINETIQ_DATABASE_OWNER_URL?.trim();
  if (!ownerUrl) throw new Error("Thiếu KINETIQ_DATABASE_OWNER_URL (xem .env.example ở gốc repo)");
  await assertOwnerRole(ownerUrl);

  const boss = createBoss(ownerUrl, {
    migrate: true,
    createSchema: true,
    schedule: false,
    supervise: false,
    registerInstance: false,
    application_name: "kinetiq-queue-migrate",
  });
  boss.on("error", (error) => console.error("pg-boss lỗi:", error.message));
  await boss.start();
  try {
    console.log(`Schema ${PGBOSS_SCHEMA}: phiên bản ${await boss.schemaVersion()}`);
    const created = await ensureQueues(boss);
    console.log(created.length ? `Đã tạo hàng đợi: ${created.join(", ")}` : "Hàng đợi đã đủ");
  } finally {
    await boss.stop({ graceful: true, timeout: 10_000 });
  }

  const grants = readFileSync(new URL("../../sql/grant-pgboss-privileges.sql", import.meta.url), "utf8");
  await withClient(ownerUrl, async (client) => {
    await client.query(grants);
    await verifyPrivileges(client);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await migrateQueue();
}
