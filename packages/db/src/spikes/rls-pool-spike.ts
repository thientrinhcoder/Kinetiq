// Spike: RLS của Postgres có giữ đúng ngữ cảnh người dùng khi Drizzle chạy trên pool `pg` dùng
// chung kết nối giữa các request song song không?
//
// Script tự tạo bảng thử `spike_notes` (RLS bật và FORCE) bằng kinetiq_owner, đọc bằng kinetiq_app
// qua pool `max: 2`, so hai cách đặt ngữ cảnh:
// - `set_config(…, true)` (cấp transaction): bản nháp withUserContext, phải không rò;
// - `set_config(…, false)` (cấp phiên): ca đối chứng, phải rò để chứng minh phép đo đủ nhạy.
// In bảng kết quả, xoá bảng thử, thoát mã 1 khi kết quả lệch mong đợi.
// Chạy: pnpm --filter @kinetiq/db spike:rls-pool (đọc `.env` ở gốc repo).
import { pathToFileURL } from "node:url";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

type Role = "admin" | "member";
type ContextScope = "transaction" | "session";
type Database = NodePgDatabase;
type Executor = Pick<Database, "execute">;

interface UserContext {
  userId: string;
  role: Role;
}

/** Một tác vụ mô phỏng một request: có người dùng hoặc không có ngữ cảnh (`null`). */
type Actor = UserContext | null;

interface Observation {
  actor: string;
  pid: number;
  owners: string[];
  order: number;
}

interface CaseResult {
  name: string;
  scope: ContextScope;
  tasks: number;
  connections: number;
  userSwitches: number;
  leaks: number;
  expectLeak: boolean;
}

const USER_A: UserContext = { userId: "spike-user-a", role: "member" };
const USER_B: UserContext = { userId: "spike-user-b", role: "member" };
const SEED: Record<string, number> = { [USER_A.userId]: 3, [USER_B.userId]: 2 };
const ANONYMOUS = "(không ngữ cảnh)";
const LOAD_TASKS = 210;
const SLEEP_TASKS = 60;
const POOL_MAX = 2;

const SETUP_SQL = `
DROP TABLE IF EXISTS spike_notes;
CREATE TABLE spike_notes (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL,
  body text NOT NULL
);
INSERT INTO spike_notes (user_id, body) VALUES
  ('${USER_A.userId}', 'ghi chú A 1'), ('${USER_A.userId}', 'ghi chú A 2'), ('${USER_A.userId}', 'ghi chú A 3'),
  ('${USER_B.userId}', 'ghi chú B 1'), ('${USER_B.userId}', 'ghi chú B 2');
ALTER TABLE spike_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE spike_notes FORCE ROW LEVEL SECURITY;
CREATE POLICY spike_notes_select ON spike_notes FOR SELECT USING (
  user_id = nullif(current_setting('app.user_id', true), '')
  OR nullif(current_setting('app.role', true), '') = 'admin'
);
CREATE POLICY spike_notes_insert ON spike_notes FOR INSERT
  WITH CHECK (user_id = nullif(current_setting('app.user_id', true), ''));
CREATE POLICY spike_notes_update ON spike_notes FOR UPDATE
  USING (user_id = nullif(current_setting('app.user_id', true), ''))
  WITH CHECK (user_id = nullif(current_setting('app.user_id', true), ''));
CREATE POLICY spike_notes_delete ON spike_notes FOR DELETE
  USING (user_id = nullif(current_setting('app.user_id', true), ''));
`;

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Thiếu ${key} (xem .env.example ở gốc repo)`);
  return value;
}

async function withOwner(ownerUrl: string, statement: string): Promise<void> {
  const client = new pg.Client({ connectionString: ownerUrl });
  await client.connect();
  try {
    await client.query(statement);
  } finally {
    await client.end();
  }
}

function openPool(appUrl: string, max: number): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({ connectionString: appUrl, max });
  return { db: drizzle({ client: pool }), pool };
}

/**
 * Bản nháp withUserContext: một transaction, đặt hai GUC, rồi chạy callback trên `tx`.
 * `scope = "transaction"` truyền `is_local = true` nên Postgres tự xoá GUC khi COMMIT/ROLLBACK.
 * `scope = "session"` chỉ dùng cho ca đối chứng.
 */
async function withUserContext<T>(
  db: Database,
  context: UserContext,
  run: (tx: Executor) => Promise<T>,
  scope: ContextScope = "transaction",
): Promise<T> {
  const isLocal = scope === "transaction";
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.user_id', ${context.userId}, ${isLocal}), set_config('app.role', ${context.role}, ${isLocal})`,
    );
    return run(tx);
  });
}

async function readNotes(executor: Executor, sleepSeconds: number): Promise<{ pid: number; owners: string[] }> {
  if (sleepSeconds > 0) await executor.execute(sql`select pg_sleep(${sleepSeconds})`);
  const result = await executor.execute<{ pid: number; owners: string[] }>(
    sql`select pg_backend_pid() as pid, coalesce(array_agg(user_id order by id), '{}') as owners from spike_notes`,
  );
  const row = result.rows[0];
  if (!row) throw new Error("Truy vấn spike_notes không trả dòng tổng hợp");
  return row;
}

function actorName(actor: Actor): string {
  return actor ? actor.userId : ANONYMOUS;
}

/** Tác vụ rò khi thấy dòng không phải của mình, hoặc số dòng khác số đã gieo. */
function isLeak(observation: Observation): boolean {
  const expected = SEED[observation.actor] ?? 0;
  return (
    observation.owners.length !== expected || observation.owners.some((owner) => owner !== observation.actor)
  );
}

/** Đếm số lần một kết nối phục vụ người dùng khác với tác vụ liền trước trên chính kết nối đó. */
function countUserSwitches(observations: Observation[]): number {
  const lastActorByPid = new Map<number, string>();
  let switches = 0;
  for (const observation of [...observations].sort((a, b) => a.order - b.order)) {
    const previous = lastActorByPid.get(observation.pid);
    if (previous !== undefined && previous !== observation.actor) switches += 1;
    lastActorByPid.set(observation.pid, observation.actor);
  }
  return switches;
}

/** Tải song song: tác vụ xoay vòng A, B, không ngữ cảnh; tác vụ không ngữ cảnh đọc ngoài transaction. */
async function runLoad(
  appUrl: string,
  name: string,
  scope: ContextScope,
  tasks: number,
  sleepSeconds: number,
  expectLeak: boolean,
): Promise<CaseResult> {
  const { db, pool } = openPool(appUrl, POOL_MAX);
  const actors: Actor[] = [USER_A, USER_B, null];
  let order = 0;
  try {
    const observations = await Promise.all(
      Array.from({ length: tasks }, async (_, i): Promise<Observation> => {
        const actor = actors[i % actors.length] ?? null;
        const seen = actor
          ? await withUserContext(db, actor, (tx) => readNotes(tx, sleepSeconds), scope)
          : await readNotes(db, sleepSeconds);
        return { actor: actorName(actor), ...seen, order: order++ };
      }),
    );
    return {
      name,
      scope,
      tasks,
      connections: new Set(observations.map((o) => o.pid)).size,
      userSwitches: countUserSwitches(observations),
      leaks: observations.filter(isLeak).length,
      expectLeak,
    };
  } finally {
    await pool.end();
  }
}

class PlannedRollback extends Error {}

/** Transaction ném lỗi sau khi đặt ngữ cảnh A; kết nối kế tiếp (pool max 1, cùng pid) phải sạch ngữ cảnh. */
async function runFailedTransaction(appUrl: string, scope: ContextScope): Promise<CaseResult> {
  const { db, pool } = openPool(appUrl, 1);
  try {
    let pidInside = 0;
    try {
      await withUserContext(
        db,
        USER_A,
        async (tx) => {
          pidInside = (await readNotes(tx, 0)).pid;
          throw new PlannedRollback("lỗi giả lập giữa transaction");
        },
        scope,
      );
    } catch (error) {
      if (!(error instanceof PlannedRollback)) throw error;
    }
    const after = await db.execute<{ pid: number; user_id: string | null; role: string | null; visible: number }>(
      sql`select pg_backend_pid() as pid,
        nullif(current_setting('app.user_id', true), '') as user_id,
        nullif(current_setting('app.role', true), '') as role,
        (select count(*)::int from spike_notes) as visible`,
    );
    const row = after.rows[0];
    if (!row) throw new Error("Không đọc được ngữ cảnh sau transaction lỗi");
    if (row.pid !== pidInside) throw new Error("Pool max 1 nhưng kết nối kế tiếp khác pid, ca không hợp lệ");
    const leaked = row.user_id !== null || row.role !== null || row.visible !== 0;
    return {
      name: "Transaction lỗi giữa chừng, kết nối kế tiếp",
      scope,
      tasks: 2,
      connections: 1,
      userSwitches: 1,
      leaks: leaked ? 1 : 0,
      expectLeak: false,
    };
  } finally {
    await pool.end();
  }
}

/** Pool mới, truy vấn ngoài transaction, không đặt GUC nào: phải nhận 0 dòng. */
async function runNoContext(appUrl: string): Promise<CaseResult> {
  const { db, pool } = openPool(appUrl, POOL_MAX);
  try {
    const seen = await readNotes(db, 0);
    return {
      name: "Thiếu ngữ cảnh, ngoài transaction",
      scope: "transaction",
      tasks: 1,
      connections: 1,
      userSwitches: 0,
      leaks: seen.owners.length,
      expectLeak: false,
    };
  } finally {
    await pool.end();
  }
}

/** Trong ngữ cảnh A, ghi dòng mang user_id của B phải bị chính sách INSERT chặn (mã 42501). */
async function runCrossWrite(appUrl: string): Promise<CaseResult> {
  const { db, pool } = openPool(appUrl, 1);
  let blocked = false;
  try {
    await withUserContext(db, USER_A, (tx) =>
      tx.execute(sql`insert into spike_notes (user_id, body) values (${USER_B.userId}, 'ghi chéo')`),
    );
  } catch (error) {
    const code = (error as { cause?: { code?: string }; code?: string }).cause?.code ?? (error as { code?: string }).code;
    if (code !== "42501") throw error;
    blocked = true;
  } finally {
    await pool.end();
  }
  return {
    name: "Ghi dòng của B trong ngữ cảnh A",
    scope: "transaction",
    tasks: 1,
    connections: 1,
    userSwitches: 0,
    leaks: blocked ? 0 : 1,
    expectLeak: false,
  };
}

function passed(result: CaseResult): boolean {
  return result.expectLeak ? result.leaks > 0 : result.leaks === 0;
}

function printTable(results: CaseResult[]): void {
  const header = ["Ca", "set_config", "Tác vụ", "Kết nối", "Đổi người dùng/kết nối", "Lần rò", "Mong đợi", "Đạt"];
  const rows = results.map((r) => [
    r.name,
    r.scope === "transaction" ? "(…, true)" : "(…, false)",
    String(r.tasks),
    String(r.connections),
    String(r.userSwitches),
    String(r.leaks),
    r.expectLeak ? "có rò" : "0 rò",
    passed(r) ? "ĐẠT" : "TRƯỢT",
  ]);
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  console.log([line(header), line(header.map(() => "---")), ...rows.map(line)].join("\n"));
}

export async function runSpike(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  const ownerUrl = required(env, "KINETIQ_DATABASE_OWNER_URL");
  const appUrl = required(env, "KINETIQ_DATABASE_URL");

  await withOwner(ownerUrl, SETUP_SQL);
  console.log("Đã tạo bảng thử spike_notes (RLS ENABLE + FORCE), gieo 3 dòng A và 2 dòng B");
  try {
    const results = [
      await runLoad(appUrl, `Tải song song ${LOAD_TASKS} tác vụ`, "transaction", LOAD_TASKS, 0, false),
      await runLoad(appUrl, `Tải có pg_sleep(0.01), ${SLEEP_TASKS} tác vụ`, "transaction", SLEEP_TASKS, 0.01, false),
      await runFailedTransaction(appUrl, "transaction"),
      await runNoContext(appUrl),
      await runCrossWrite(appUrl),
      await runLoad(appUrl, `Đối chứng: tải song song ${LOAD_TASKS} tác vụ`, "session", LOAD_TASKS, 0, true),
      await runFailedTransaction(appUrl, "session"),
    ];
    printTable(results);
    const ok = results.every(passed);
    console.log(
      ok
        ? "KẾT LUẬN: set_config(…, true) không rò; set_config(…, false) rò sang tác vụ kế tiếp trên cùng kết nối."
        : "KẾT LUẬN: có ca TRƯỢT, xem bảng trên.",
    );
    return ok;
  } finally {
    await withOwner(ownerUrl, "DROP TABLE IF EXISTS spike_notes");
    console.log("Đã xoá bảng thử spike_notes");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ok = await runSpike();
  process.exitCode = ok ? 0 : 1;
}
