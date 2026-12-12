// Kiểm RLS phủ mọi bảng cá nhân: mỗi bảng trong schema `public` có cột `user_id` (trừ bảng auth) phải
// bật ENABLE và FORCE ROW LEVEL SECURITY và có policy chung (áp cho PUBLIC) cho đủ SELECT, INSERT,
// UPDATE, DELETE. Ngoài ra chỉ chấp nhận policy SELECT riêng cho kinetiq_scheduler; policy áp cho role
// khác bị báo vì nó làm lệch quy tắc chung mà không ai kiểm.
// Đọc catalog bằng role kinetiq_app (pg_class, pg_policies đọc được với mọi role).
// Thoát mã 1 khi có bảng hở hoặc không thấy bảng cá nhân nào.
// Chạy: pnpm --filter @kinetiq/db rls:check (đọc `.env` ở gốc repo).
import { pathToFileURL } from "node:url";
import pg from "pg";

/**
 * Bảng Better Auth, bộ đếm đăng nhập và link mời: được đọc lúc đăng nhập, trước khi có ngữ cảnh người dùng,
 * nên không bật RLS dù có cột `user_id` (`session`, `account`, `passkey`).
 */
export const RLS_EXCLUDED_TABLES: readonly string[] = [
  "user",
  "session",
  "account",
  "verification",
  "passkey",
  "login_throttle",
  "member_invite",
];

const REQUIRED_COMMANDS = ["SELECT", "INSERT", "UPDATE", "DELETE"] as const;

/** Role duy nhất được có policy bổ sung, và chỉ cho SELECT (đọc danh sách cần đồng bộ). */
export const SCHEDULER_ROLE = "kinetiq_scheduler";

export interface PolicyState {
  name: string;
  /** `pg_policies.cmd`: SELECT, INSERT, UPDATE, DELETE hoặc ALL. */
  command: string;
  /** `pg_policies.roles`; policy chung có `{public}`. */
  roles: string[];
}

export interface TableRlsState {
  tableName: string;
  rlsEnabled: boolean;
  rlsForced: boolean;
  policies: PolicyState[];
}

function isSchedulerSelect(policy: PolicyState): boolean {
  return policy.command === "SELECT" && policy.roles.length === 1 && policy.roles[0] === SCHEDULER_ROLE;
}

export interface RlsGap {
  tableName: string;
  problems: string[];
}

export interface RlsReport {
  checked: string[];
  gaps: RlsGap[];
}

/** Đối chiếu trạng thái catalog với yêu cầu; hàm thuần, không chạm database. */
export function findRlsGaps(
  states: readonly TableRlsState[],
  excluded: readonly string[] = RLS_EXCLUDED_TABLES,
): RlsReport {
  const personal = states.filter((state) => !excluded.includes(state.tableName));
  const gaps: RlsGap[] = [];
  for (const state of personal) {
    const problems: string[] = [];
    if (!state.rlsEnabled) problems.push("chưa ENABLE ROW LEVEL SECURITY");
    if (!state.rlsForced) problems.push("chưa FORCE ROW LEVEL SECURITY");
    const general = state.policies.filter((policy) => policy.roles.includes("public"));
    const invalid = state.policies.filter(
      (policy) => !policy.roles.includes("public") && !isSchedulerSelect(policy),
    );
    for (const policy of invalid) {
      problems.push(
        `policy ${policy.name} (${policy.command} cho ${policy.roles.join(", ")}) ngoài quy tắc: chỉ nhận policy chung cho PUBLIC hoặc SELECT riêng cho ${SCHEDULER_ROLE}`,
      );
    }
    const covers = new Set(general.map((policy) => policy.command));
    const missing = covers.has("ALL") ? [] : REQUIRED_COMMANDS.filter((command) => !covers.has(command));
    if (missing.length > 0) problems.push(`thiếu policy chung ${missing.join(", ")}`);
    if (problems.length > 0) gaps.push({ tableName: state.tableName, problems });
  }
  return { checked: personal.map((state) => state.tableName), gaps };
}

const CATALOG_QUERY = `
select c.relname as "tableName",
       c.relrowsecurity as "rlsEnabled",
       c.relforcerowsecurity as "rlsForced",
       coalesce(
         json_agg(json_build_object('name', p.policyname, 'command', p.cmd, 'roles', p.roles::text[])
                  order by p.policyname) filter (where p.policyname is not null),
         '[]') as "policies"
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
join pg_attribute a on a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped
left join pg_policies p on p.schemaname = n.nspname and p.tablename = c.relname
where n.nspname = 'public' and c.relkind in ('r', 'p')
group by c.relname, c.relrowsecurity, c.relforcerowsecurity
order by c.relname`;

async function readCatalog(url: string): Promise<TableRlsState[]> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<TableRlsState>(CATALOG_QUERY);
    return rows;
  } finally {
    await client.end();
  }
}

/** In kết quả từng bảng; trả `true` khi mọi bảng cá nhân đạt. */
export async function runRlsCheck(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  const url = env.KINETIQ_DATABASE_URL?.trim();
  if (!url) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem .env.example ở gốc repo)");

  const report = findRlsGaps(await readCatalog(url));
  if (report.checked.length === 0) {
    console.error("TRƯỢT: không thấy bảng cá nhân nào có cột user_id (sai database hoặc chưa migrate?)");
    return false;
  }
  const gapByTable = new Map(report.gaps.map((gap) => [gap.tableName, gap.problems]));
  for (const tableName of report.checked) {
    const problems = gapByTable.get(tableName);
    console.log(problems ? `TRƯỢT ${tableName}: ${problems.join("; ")}` : `ĐẠT   ${tableName}`);
  }
  console.log(
    report.gaps.length === 0
      ? `RLS phủ đủ ${report.checked.length} bảng cá nhân (loại trừ: ${RLS_EXCLUDED_TABLES.join(", ")})`
      : `${report.gaps.length}/${report.checked.length} bảng cá nhân chưa đủ RLS`,
  );
  return report.gaps.length === 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = (await runRlsCheck()) ? 0 : 1;
  } catch (error) {
    console.error(`rls:check lỗi: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
