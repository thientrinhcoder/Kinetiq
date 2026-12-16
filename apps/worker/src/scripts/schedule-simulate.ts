// Chạy lịch đồng bộ của một ngày bằng đồng hồ giả: đi từng phút trong cửa sổ của ngày, gọi đúng hàm
// fan-out của handler `sync-schedule` (mốc cố định ở 6 giờ chẵn, nhịp buổi sáng mỗi phút), gửi
// job vào pg-boss thật của database trong apps/worker/.env, rồi đếm job `sync-user` trong `pgboss.job`
// theo người. Đạt khi mỗi người đủ job đúng như `plannedSlotsForDay` (7, hoặc 6 khi mốc buổi sáng trùng mốc cố định); chạy lại không tăng số job.
// Chạy: pnpm --filter @kinetiq/worker schedule:simulate -- --date 2026-12-09
import { pathToFileURL } from "node:url";
import { createDatabase, type Database } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { createBoss } from "../boss.js";
import { formatSlot, jobIdFromKey } from "../job-keys.js";
import { loadSyncTargets } from "../list-sync-targets.js";
import { QUEUES } from "../queues.js";
import { runScheduleTick } from "../schedule/fan-out.js";
import {
  addDays,
  FIXED_SLOT_TIMES,
  MORNING_LEAD_MINUTES,
  plannedJobKey,
  plannedSlotsForDay,
  zonedInstant,
} from "../schedule/slots.js";
import { parseScheduleArgs, seedScheduleTestUsers, workerDatabaseUrl } from "./schedule-test-users.js";

const MINUTE_MS = 60_000;
/** Job nhịp thật được tạo vài giây sau đầu phút (đo ở spike #43); đồng hồ giả lệch tương tự. */
const TICK_DELAY_MS = 3_000;

/**
 * Cửa sổ của ngày `date`: `[date 00:00 − MORNING_LEAD_MINUTES, ngày sau 00:00 − MORNING_LEAD_MINUTES)`; với mốc buổi
 * sáng đúng giờ `morning_time` (lùi 0 phút) là cả ngày `date`. Gồm 6 mốc cố định của `date` và mọi mốc buổi sáng của
 * ngày `date`, không lấn sang ngày sau.
 */
export function simulationWindow(date: string): { from: Date; to: Date } {
  const lead = MORNING_LEAD_MINUTES * MINUTE_MS;
  return {
    from: new Date(zonedInstant(date, "00:00").getTime() - lead),
    to: new Date(zonedInstant(addDays(date, 1), "00:00").getTime() - lead),
  };
}

export interface SimulationRun {
  ticks: number;
  sent: number;
  skipped: number;
}

/** Đi từng phút trong cửa sổ, gọi fan-out như worker sẽ gọi ở mỗi job nhịp. */
export async function simulateDay(deps: { boss: PgBoss; db: Database }, date: string): Promise<SimulationRun> {
  const { from, to } = simulationWindow(date);
  const run: SimulationRun = { ticks: 0, sent: 0, skipped: 0 };
  const fixed = new Set<string>(FIXED_SLOT_TIMES);
  for (let minute = from.getTime(); minute < to.getTime(); minute += MINUTE_MS) {
    const at = new Date(minute + TICK_DELAY_MS);
    const hhmm = formatSlot(at).slice(11, 16);
    const ticks = [
      ...(fixed.has(hhmm) ? [{ kind: "schedule" as const, time: hhmm }] : []),
      { kind: "morning" as const },
    ];
    for (const tick of ticks) {
      const result = await runScheduleTick(deps, tick, at);
      run.ticks += 1;
      run.sent += result.sent;
      run.skipped += result.skipped;
    }
  }
  return run;
}

interface CountRow {
  user_id: string;
  run_trigger: string | null;
  slot: string;
  planned: boolean;
}

async function main(): Promise<void> {
  const options = parseScheduleArgs(process.argv.slice(2));
  const url = workerDatabaseUrl();
  const { db, pool } = createDatabase(url);
  const boss = createBoss(url, { schedule: false, supervise: false });
  boss.on("error", (error) => console.error("[schedule:simulate] pg-boss lỗi:", error.message));
  let ok: boolean;
  try {
    await boss.start();
    if (options.seed) await seedScheduleTestUsers(db);
    const targets = await loadSyncTargets(db);
    const planned = plannedSlotsForDay(targets, options.date);
    const { from, to } = simulationWindow(options.date);
    console.log(
      `Đồng hồ giả: ${formatSlot(from)} → ${formatSlot(to)} (mỗi phút), ${targets.length} kết nối, ` +
        `${planned.length} job dự kiến`,
    );

    const run = await simulateDay({ boss, db }, options.date);
    console.log(`Lần chạy này: ${run.ticks} nhịp, gửi mới ${run.sent} job, ${run.skipped} job đã có (bỏ qua)`);

    const ids = planned.map((p) => jobIdFromKey(QUEUES.syncUser, plannedJobKey(p)));
    const users = [...new Set(targets.map((t) => t.userId))];
    const { rows } = await pool.query<CountRow>(
      `select data->>'userId' as user_id, data->>'runTrigger' as run_trigger, data->>'slot' as slot,
              id = any($1::uuid[]) as planned
         from pgboss.job
        where name = $2 and data->>'trigger' = 'scheduled' and data->>'userId' = any($3::text[])
          and data->>'slot' >= $4 and data->>'slot' < $5
        order by 1, 3, 2`,
      [ids, QUEUES.syncUser, users, formatSlot(from), formatSlot(to)],
    );

    console.log("\nJob sync-user trong pgboss.job theo người (mốc trong cửa sổ):");
    const failures: string[] = [];
    for (const userId of users) {
      const mine = rows.filter((r) => r.user_id === userId);
      const expected = planned.filter((p) => p.userId === userId).length;
      const matched = mine.filter((r) => r.planned).length;
      const morning = mine.filter((r) => r.run_trigger === "morning").map((r) => r.slot.slice(11, 16));
      console.log(
        `  ${userId}: ${mine.length} job (đúng kế hoạch ${matched}/${expected}), ` +
          `buổi sáng: ${morning.join(", ") || "không có"}`,
      );
      if (mine.length !== expected || matched !== expected) {
        failures.push(`${userId} có ${mine.length} job, ${matched}/${expected} đúng kế hoạch`);
      }
    }
    ok = failures.length === 0 && users.length > 0;
    console.log(
      ok
        ? `\nKết luận: ĐẠT, mỗi người đủ job theo kế hoạch (${planned.length} job cho ${users.length} người), không job trùng.`
        : `\nKết luận: KHÔNG ĐẠT. ${failures.join("; ") || "không có người nào để đồng bộ"}`,
    );
  } finally {
    await boss.stop({ graceful: false });
    await pool.end();
  }
  if (!ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error("[schedule:simulate] lỗi:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
