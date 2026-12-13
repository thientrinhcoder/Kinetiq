// Lệnh `pnpm --filter @kinetiq/worker sync:verify-idempotent -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD`:
// đồng bộ cùng cửa sổ hai lần (trigger `manual`) rồi in số dòng mười một bảng của người đó trước, sau lần 1,
// sau lần 2. Đạt khi mười bảng dữ liệu không đổi giữa hai lần, `sync_runs` tăng đúng một dòng mỗi lần, và
// bản thô trong cửa sổ giữ id và băm (chỉ `fetched_at` mới hơn). Bản thô lần 1 không chạm tới (chi tiết buổi
// tập đã có và cũ hơn khoảng kéo lại 3 ngày gần nhất, cửa sổ `daily-stress` 7 ngày của lần đồng bộ khác cắt
// ngang khoảng) thì lần 2 cũng không chạm: giữ nguyên cả `fetched_at`. Không đạt thì mã thoát 1.
import {
  activities,
  activityDetails,
  bodyMeasurements,
  createDatabase,
  cycleDays,
  dailyMetrics,
  daySeries,
  fitnessMetrics,
  hrSamples,
  rawPayloads,
  sleeps,
  syncRuns,
  withUserContext,
  type Database,
  type DataSource,
} from "@kinetiq/db";
import { activityIdOfDetailEndpoint, GARMIN_BASE_URL_ENV, GARMIN_DEFAULT_BASE_URL } from "@kinetiq/sources";
import { and, count, eq, gte, lte } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { assertDateRange } from "../sync/date-range.js";
import { activityDetailRefreshFrom, syncUser } from "../sync/sync-user.js";
import { parseCommonArgs, requireDatabaseUrl } from "./cli-args.js";

const USAGE = "sync:verify-idempotent -- --user <id> --from YYYY-MM-DD --to YYYY-MM-DD [--source garmin]";

const TABLES = {
  raw_payloads: rawPayloads,
  daily_metrics: dailyMetrics,
  sleeps,
  hr_samples: hrSamples,
  activities,
  day_series: daySeries,
  activity_details: activityDetails,
  fitness_metrics: fitnessMetrics,
  body_measurements: bodyMeasurements,
  cycle_days: cycleDays,
  sync_runs: syncRuns,
} satisfies Record<string, PgTable & { userId: unknown; source: unknown }>;
type TableName = keyof typeof TABLES;
const TABLE_NAMES = Object.keys(TABLES) as TableName[];

interface RawRowState {
  /** Bản thô chi tiết buổi tập: ngoài khoảng kéo lại 3 ngày gần nhất thì chỉ kéo một lần. */
  detail: boolean;
  windowStart: string;
  id: string;
  hash: string;
  fetchedAt: Date;
  updatedAt: Date;
}

interface Snapshot {
  counts: Record<TableName, number>;
  /** Bản thô có `window_start` trong cửa sổ, theo khoá `endpoint|window_start`. */
  raw: Map<string, RawRowState>;
}

interface Scope {
  userId: string;
  source: DataSource;
  from: string;
  to: string;
}

async function snapshot(db: Database, scope: Scope): Promise<Snapshot> {
  return withUserContext(db, { userId: scope.userId, role: "member" }, async (tx) => {
    const counts = {} as Record<TableName, number>;
    for (const name of TABLE_NAMES) {
      const table = TABLES[name];
      const [row] = await tx
        .select({ n: count() })
        .from(table)
        .where(and(eq(table.userId, scope.userId), eq(table.source, scope.source)));
      counts[name] = row?.n ?? 0;
    }
    const rows = await tx
      .select({
        id: rawPayloads.id,
        endpoint: rawPayloads.endpoint,
        windowStart: rawPayloads.windowStart,
        hash: rawPayloads.payloadHash,
        fetchedAt: rawPayloads.fetchedAt,
        updatedAt: rawPayloads.updatedAt,
      })
      .from(rawPayloads)
      .where(
        and(
          eq(rawPayloads.userId, scope.userId),
          eq(rawPayloads.source, scope.source),
          gte(rawPayloads.windowStart, scope.from),
          lte(rawPayloads.windowStart, scope.to),
        ),
      );
    const raw = new Map(rows.map((r) => [`${r.endpoint}|${r.windowStart}`, { ...r, detail: activityIdOfDetailEndpoint(r.endpoint) !== null }]));
    return { counts, raw };
  });
}

/**
 * So bản thô sau lần 1 và lần 2: trả số dòng chỉ đổi `fetched_at` và danh sách vi phạm. Dòng lần 1 không
 * kéo lại (`fetched_at` bằng trước lần 1, hoặc chi tiết buổi tập trước `refreshFrom`) phải giữ nguyên ở lần 2.
 */
function compareRaw(before: Snapshot["raw"], first: Snapshot["raw"], second: Snapshot["raw"], refreshFrom: string) {
  const problems: string[] = [];
  let fetchedOnly = 0;
  let changedHash = 0;
  for (const [key, a] of first) {
    const b = second.get(key);
    if (!b) {
      problems.push(`${key}: mất sau lần 2`);
      continue;
    }
    if (a.id !== b.id) problems.push(`${key}: id đổi (bị xoá rồi thêm lại)`);
    const untouched =
      (a.detail && a.windowStart < refreshFrom) || before.get(key)?.fetchedAt.getTime() === a.fetchedAt.getTime();
    if (untouched) {
      if (a.hash !== b.hash || a.fetchedAt.getTime() !== b.fetchedAt.getTime()) {
        problems.push(`${key}: lần 1 không kéo lại mà lần 2 kéo lại`);
      } else {
        fetchedOnly += 1;
      }
      continue;
    }
    if (b.fetchedAt.getTime() <= a.fetchedAt.getTime()) problems.push(`${key}: fetched_at không mới hơn`);
    if (a.hash === b.hash) {
      if (a.updatedAt.getTime() !== b.updatedAt.getTime()) problems.push(`${key}: băm trùng mà updated_at đổi`);
      else fetchedOnly += 1;
    } else {
      changedHash += 1;
    }
  }
  for (const key of second.keys()) if (!first.has(key)) problems.push(`${key}: dòng mới ở lần 2`);
  return { fetchedOnly, changedHash, problems };
}

async function runOnce(db: Database, scope: Scope, label: string): Promise<boolean> {
  const result = await syncUser(db, undefined, { ...scope, trigger: "manual" });
  console.log(`${label}: sync_runs ${result.runId} ${result.status}`);
  if (result.status === "failed") {
    console.error(`Lỗi: ${result.errorMessage}${result.errorCode ? ` (${result.errorCode})` : ""}`);
    return false;
  }
  return true;
}

async function main(): Promise<number> {
  const args = parseCommonArgs(process.argv.slice(2), USAGE);
  assertDateRange(args);
  const scope: Scope = { userId: args.userId, source: args.source, from: args.from, to: args.to };
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    console.log(`Nguồn ${args.source}: ${process.env[GARMIN_BASE_URL_ENV] || GARMIN_DEFAULT_BASE_URL}`);
    console.log(`Đồng bộ ${args.userId} từ ${args.from} tới ${args.to} hai lần…`);
    const before = await snapshot(db, scope);
    if (!(await runOnce(db, scope, "Lần 1"))) return 1;
    const first = await snapshot(db, scope);
    if (!(await runOnce(db, scope, "Lần 2"))) return 1;
    const second = await snapshot(db, scope);

    const failures: string[] = [];
    const rows = Object.fromEntries(
      TABLE_NAMES.map((name) => {
        const expected = name === "sync_runs" ? first.counts[name] + 1 : first.counts[name];
        const ok = second.counts[name] === expected && (name !== "sync_runs" || first.counts[name] === before.counts[name] + 1);
        if (!ok) failures.push(name);
        return [
          name,
          {
            "trước": before.counts[name],
            "sau lần 1": first.counts[name],
            "sau lần 2": second.counts[name],
            "chênh (2 − 1)": second.counts[name] - first.counts[name],
            "kết quả": ok ? "đạt" : "KHÁC",
          },
        ];
      }),
    );
    console.table(rows);

    const raw = compareRaw(before.raw, first.raw, second.raw, activityDetailRefreshFrom(new Date()));
    console.log(
      `raw_payloads trong cửa sổ: ${second.raw.size} dòng; ${raw.fetchedOnly} dòng băm trùng chỉ đổi fetched_at, ` +
        `${raw.changedHash} dòng băm khác (nguồn trả nội dung mới)`,
    );
    for (const problem of raw.problems) console.error(`  KHÁC ${problem}`);

    if (failures.length > 0 || raw.problems.length > 0) {
      console.error(
        `KHÔNG ĐẠT: ${[...failures, ...(raw.problems.length > 0 ? ["raw_payloads (id, băm, fetched_at)"] : [])].join(", ")}`,
      );
      return 1;
    }
    console.log("ĐẠT: đồng bộ lại cùng cửa sổ không sinh dòng trùng; sync_runs thêm đúng một dòng mỗi lần.");
    return 0;
  } finally {
    await pool.end();
  }
}

main().then(
  (code) => process.exit(code),
  (err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  },
);
