// Spike #43: pg-boss chạy đúng giờ với một worker và không sinh job trùng khi worker khởi động lại.
//
// Mọi thứ chạy bằng kinetiq_app (KINETIQ_DATABASE_URL) trên schema `pgboss` đã tạo bằng queue:migrate,
// chỉ đụng các hàng đợi `spike-*` (xoá và tạo lại đầu mỗi lần chạy; giữ job sau khi chạy để đếm bằng SQL).
// Script cha lập lịch rồi chạy worker con (chính tệp này với `--child`), và lần lượt:
//   P1  chạy bình thường: cron `* * * * *` (Asia/Ho_Chi_Minh) sinh job tick mỗi phút; handler tick gửi
//       job đồng bộ cho 3 người với khoá `<user>:<mốc>`, nghỉ 2 giây giữa từng người;
//   P2  SIGKILL worker giữa lúc đang gửi (sau job đồng bộ đầu tiên của mốc), chạy lại ngay: job tick
//       treo hết hạn sau 15 giây, được thử lại và gửi lại cả 3 người;
//   P3  SIGTERM (tắt êm) rồi chạy lại ngay giữa giờ;
//   P4  tắt hẳn qua một mốc thưa (cron `MM HH * * *`) hơn 60 giây rồi mới chạy lại: so `missed: 'once'`
//       với mặc định `missed: 'skip'`.
// Mỗi người, mỗi mốc gửi vào hai hàng đợi: `spike-sync-user` chống trùng bằng id cố định (cách của
// sendSyncUser) và `spike-sync-user-naive` chỉ có singletonKey (đối chứng: phải thấy trùng để chứng minh
// phép đo đủ nhạy). Cuối cùng in số job theo khoá, độ trễ cron, kết luận; thoát mã 1 khi lệch mong đợi.
// Chạy: pnpm --filter @kinetiq/worker spike:pgboss (đọc apps/worker/.env), mất khoảng 6–8 phút.
import { spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";
import type { JobWithMetadata, PgBoss } from "pg-boss";
import { createBoss } from "../boss.js";
import { formatSlot, jobIdFromKey, scheduledSlotOf, SYNC_TIME_ZONE, syncUserKey } from "../job-keys.js";

const Q = {
  tick: "spike-tick",
  tz: "spike-tz",
  sparseOnce: "spike-sparse-once",
  sparseSkip: "spike-sparse-skip",
  sync: "spike-sync-user",
  naive: "spike-sync-user-naive",
} as const;
const SCHEDULED = [Q.tick, Q.tz, Q.sparseOnce, Q.sparseSkip] as const;
const USERS = ["spike-user-1", "spike-user-2", "spike-user-3"] as const;
const TICK_EXPIRE_SECONDS = 15;
const FAN_OUT_PAUSE_MS = 2_000;
const CRON_INTERVAL_SECONDS = 10;
const DEADLINE_MS = 12 * 60_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const clock = (at: Date = new Date()) =>
  at.toLocaleTimeString("vi-VN", { timeZone: SYNC_TIME_ZONE, hour12: false });

function databaseUrl(): string {
  const url = process.env.KINETIQ_DATABASE_URL?.trim();
  if (!url) throw new Error("Thiếu KINETIQ_DATABASE_URL (xem apps/worker/.env.example)");
  return url;
}

// ---------------------------------------------------------------------------------------------------
// Worker con
// ---------------------------------------------------------------------------------------------------

async function runChild(label: string): Promise<void> {
  const boss = createBoss(databaseUrl(), {
    cronMonitorIntervalSeconds: CRON_INTERVAL_SECONDS,
    superviseIntervalSeconds: 2,
    monitorIntervalSeconds: 2,
    instanceName: `spike-${label}`,
    application_name: `kinetiq-spike-${label}`,
  });
  const log = (message: string) => console.log(`${clock()} ${message}`);
  boss.on("error", (error) => log(`pg-boss lỗi: ${error.message}`));

  const fanOut = async (jobs: JobWithMetadata<object>[]) => {
    for (const job of jobs) {
      const slot = formatSlot(scheduledSlotOf(job.createdOn));
      log(`tick ${slot} (lần thử ${job.retryCount + 1}): gửi job đồng bộ cho ${USERS.length} người`);
      for (const userId of USERS) {
        const key = syncUserKey(userId, slot);
        const data = { userId, source: "garmin", trigger: "scheduled", slot };
        const id = await boss.send(Q.sync, data, { id: jobIdFromKey(Q.sync, key), singletonKey: key });
        await boss.send(Q.naive, data, { singletonKey: key });
        log(`  ${key}: ${id ? "đã gửi" : "đã có, bỏ qua"}`);
        await sleep(FAN_OUT_PAUSE_MS);
      }
    }
  };
  const noop = async () => undefined;

  await boss.start();
  await boss.work(Q.tick, { includeMetadata: true, pollingIntervalSeconds: 1 }, fanOut);
  for (const queue of [Q.tz, Q.sparseOnce, Q.sparseSkip, Q.sync, Q.naive]) {
    await boss.work(queue, { pollingIntervalSeconds: 1 }, noop);
  }
  log(`worker ${label} chạy, pid ${process.pid}`);
  process.once("SIGTERM", () => {
    log(`worker ${label} nhận SIGTERM, tắt êm`);
    boss.stop({ graceful: true, timeout: 10_000 }).then(() => process.exit(0), () => process.exit(1));
  });
}

// ---------------------------------------------------------------------------------------------------
// Script cha
// ---------------------------------------------------------------------------------------------------

interface ChildHandle {
  label: string;
  pid: number;
  process: ChildProcess;
  exited: Promise<number | null>;
}

const children: ChildHandle[] = [];
const events: string[] = [];
function note(message: string): void {
  const line = `${clock()} ${message}`;
  events.push(line);
  console.log(`[spike] ${line}`);
}

function startChild(label: string): ChildHandle {
  const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--child", label], {
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const prefix = `[worker ${label}] `;
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding("utf8");
    stream.on("data", (chunk: string) => {
      for (const line of chunk.split("\n").filter(Boolean)) console.log(prefix + line);
    });
  }
  const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
  const handle = { label, pid: child.pid!, process: child, exited };
  children.push(handle);
  note(`chạy worker ${label}, pid ${handle.pid}`);
  return handle;
}

/** Dọn worker con còn sống (đúng PID đã ghi) khi script cha thoát giữa chừng. */
function killIfRunning(child: ChildHandle): void {
  if (child.process.exitCode !== null || child.process.signalCode !== null) return;
  try {
    process.kill(child.pid, "SIGKILL");
  } catch {
    // Đã thoát giữa lúc kiểm và lúc giết.
  }
}

async function stopChild(handle: ChildHandle, signal: "SIGKILL" | "SIGTERM"): Promise<void> {
  process.kill(handle.pid, signal);
  const code = await handle.exited;
  note(`worker ${handle.label} (pid ${handle.pid}) đã dừng bằng ${signal}, mã thoát ${code ?? "null"}`);
}

async function waitFor<T>(what: string, probe: () => Promise<T | undefined>, timeoutMs = 150_000): Promise<T> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const value = await probe();
    if (value !== undefined) return value;
    await sleep(500);
  }
  throw new Error(`Hết giờ chờ: ${what}`);
}

/** Cron mỗi ngày đúng một phút giờ Việt Nam: `MM HH * * *`. */
function dailyCron(at: Date): string {
  const [hour, minute] = formatSlot(at).slice(11, 16).split(":");
  return `${Number(minute)} ${Number(hour)} * * *`;
}

function nextMinute(after: Date, marginMs: number): Date {
  const at = new Date(Math.ceil((after.getTime() + marginMs) / 60_000) * 60_000);
  return at;
}

interface TickRow {
  id: string;
  slot: string;
  state: string;
  retry_count: number;
  created_on: Date;
  latency_s: number;
}

async function ticks(db: pg.Client, queue: string): Promise<TickRow[]> {
  const { rows } = await db.query<TickRow>(
    `select id, to_char(date_trunc('minute', created_on at time zone 'UTC'), 'YYYY-MM-DD"T"HH24:MI"Z"') as slot,
            state::text as state, retry_count, created_on,
            round(extract(epoch from created_on - date_trunc('minute', created_on))::numeric, 2)::float as latency_s
       from pgboss.job where name = $1 order by created_on`,
    [queue],
  );
  return rows;
}

async function countsByKey(db: pg.Client, queue: string): Promise<Map<string, number>> {
  const { rows } = await db.query<{ key: string; n: number }>(
    `select singleton_key as key, count(*)::int as n from pgboss.job where name = $1
      group by singleton_key order by singleton_key`,
    [queue],
  );
  return new Map(rows.map((r) => [r.key, r.n]));
}

async function keysForSlot(db: pg.Client, queue: string, slotUtc: string): Promise<number> {
  const slot = formatSlot(new Date(slotUtc));
  const { rows } = await db.query<{ n: number }>(
    "select count(*)::int as n from pgboss.job where name = $1 and singleton_key like $2",
    [queue, `%:${slot}`],
  );
  return rows[0]!.n;
}

async function resetSpikeQueues(boss: PgBoss): Promise<void> {
  for (const queue of Object.values(Q)) {
    if (await boss.getQueue(queue)) {
      await boss.unschedule(queue);
      await boss.deleteQueue(queue);
    }
  }
  const tickOptions = { expireInSeconds: TICK_EXPIRE_SECONDS, retryLimit: 5, retryDelay: 1 };
  for (const queue of SCHEDULED) await boss.createQueue(queue, tickOptions);
  await boss.createQueue(Q.sync, { policy: "standard", expireInSeconds: TICK_EXPIRE_SECONDS });
  await boss.createQueue(Q.naive, { policy: "standard", expireInSeconds: TICK_EXPIRE_SECONDS });
}

async function runSpike(): Promise<boolean> {
  const url = databaseUrl();
  const boss = createBoss(url, { schedule: false, supervise: false, registerInstance: false });
  boss.on("error", (error) => note(`pg-boss (script cha) lỗi: ${error.message}`));
  await boss.start();
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const role = (await db.query<{ u: string }>("select current_user as u")).rows[0]!.u;
    note(`kết nối bằng ${role}; múi giờ lịch ${SYNC_TIME_ZONE}; lượt cron mỗi ${CRON_INTERVAL_SECONDS} giây`);
    await resetSpikeQueues(boss);

    const tzAt = nextMinute(new Date(), 90_000);
    await boss.schedule(Q.tick, "* * * * *", null, { tz: SYNC_TIME_ZONE, missed: "once" });
    await boss.schedule(Q.tz, dailyCron(tzAt), null, { tz: SYNC_TIME_ZONE });
    note(`lịch ${Q.tick}: "* * * * *"; lịch ${Q.tz}: "${dailyCron(tzAt)}" (mong đợi ${tzAt.toISOString()})`);

    // P1: chạy bình thường tới khi một mốc gửi đủ 3 người.
    let worker = startChild("A");
    const firstSlot = await waitFor("mốc đầu tiên gửi đủ 3 người", async () => {
      for (const t of await ticks(db, Q.tick)) {
        if (t.state === "completed" && (await keysForSlot(db, Q.sync, t.slot)) === USERS.length) return t.slot;
      }
      return undefined;
    });
    note(`P1 xong: mốc ${formatSlot(new Date(firstSlot))} đã gửi đủ`);

    // P2: SIGKILL giữa lúc đang gửi job đồng bộ của mốc kế tiếp.
    const crashSlot = await waitFor("mốc kế tiếp bắt đầu gửi", async () => {
      for (const t of await ticks(db, Q.tick)) {
        if (t.slot > firstSlot && t.state === "active" && (await keysForSlot(db, Q.sync, t.slot)) >= 1) return t.slot;
      }
      return undefined;
    });
    const sentBeforeCrash = await keysForSlot(db, Q.sync, crashSlot);
    await stopChild(worker, "SIGKILL");
    note(`P2: giết worker A khi mốc ${formatSlot(new Date(crashSlot))} mới gửi ${sentBeforeCrash}/${USERS.length} người`);
    worker = startChild("B");
    await waitFor("mốc bị ngắt được thử lại và gửi đủ", async () => {
      const t = (await ticks(db, Q.tick)).find((r) => r.slot === crashSlot);
      return t?.state === "completed" && (await keysForSlot(db, Q.sync, crashSlot)) === USERS.length ? true : undefined;
    });
    note("P2 xong: worker B thử lại job tick treo và gửi nốt");

    // P3: tắt êm rồi chạy lại ngay giữa giờ.
    await stopChild(worker, "SIGTERM");
    const restartAt = new Date();
    worker = startChild("C");
    const afterRestart = await waitFor("mốc sau khi chạy lại gửi đủ", async () => {
      for (const t of await ticks(db, Q.tick)) {
        if (t.created_on > restartAt && t.state === "completed" && (await keysForSlot(db, Q.sync, t.slot)) === USERS.length) {
          return t.slot;
        }
      }
      return undefined;
    });
    note(`P3 xong: worker C gửi đủ mốc ${formatSlot(new Date(afterRestart))}`);

    // P4: tắt hẳn qua một mốc thưa hơn 60 giây.
    await stopChild(worker, "SIGTERM");
    const sparseAt = nextMinute(new Date(), 15_000);
    await boss.schedule(Q.sparseOnce, dailyCron(sparseAt), null, { tz: SYNC_TIME_ZONE, missed: "once" });
    await boss.schedule(Q.sparseSkip, dailyCron(sparseAt), null, { tz: SYNC_TIME_ZONE });
    note(`P4: không có worker; mốc thưa "${dailyCron(sparseAt)}" = ${formatSlot(sparseAt)} rơi vào lúc dừng`);
    const resumeAt = sparseAt.getTime() + 70_000;
    while (Date.now() < resumeAt) await sleep(1_000);
    const resumedAt = Date.now();
    worker = startChild("D");
    await waitFor("worker D chạy lượt cron đầu và gửi đủ một mốc", async () => {
      for (const t of await ticks(db, Q.tick)) {
        if (t.created_on.getTime() > resumedAt && t.state === "completed" && (await keysForSlot(db, Q.sync, t.slot)) === USERS.length) {
          return true;
        }
      }
      return undefined;
    });
    await waitFor("job mốc thưa (missed once) xong", async () =>
      (await ticks(db, Q.sparseOnce)).some((t) => t.state === "completed") ? true : undefined,
    );
    await sleep(CRON_INTERVAL_SECONDS * 1000 + 2_000);
    await stopChild(worker, "SIGTERM");
    note("P4 xong");

    return await report(db, { tzAt, sparseAt, resumedAt: new Date(resumedAt) });
  } finally {
    for (const queue of SCHEDULED) await boss.unschedule(queue).catch(() => undefined);
    await db.end();
    await boss.stop({ graceful: false, timeout: 5_000 });
  }
}

async function report(db: pg.Client, expected: { tzAt: Date; sparseAt: Date; resumedAt: Date }): Promise<boolean> {
  const failures: string[] = [];
  console.log("\n=== Job tick theo mốc (spike-tick, cron * * * * *, missed once) ===");
  const tickRows = await ticks(db, Q.tick);
  console.table(
    tickRows.map((t) => ({
      "mốc (giờ VN)": formatSlot(new Date(t.slot)),
      "tạo lúc": clock(t.created_on),
      "trễ (s)": t.latency_s,
      "số lần thử lại": t.retry_count,
      "trạng thái": t.state,
    })),
  );
  const slots = tickRows.map((t) => t.slot);
  if (new Set(slots).size !== slots.length) failures.push("có hai job tick cho cùng một mốc");
  const latencies = tickRows.map((t) => t.latency_s).sort((a, b) => a - b);
  console.log(
    `Trễ từ đầu phút của mốc tới lúc tạo job: nhỏ nhất ${latencies[0]} s, trung vị ${latencies[Math.floor(latencies.length / 2)]} s, ` +
      `lớn nhất ${latencies.at(-1)} s (${tickRows.length} job)`,
  );
  const first = new Date(slots[0]!).getTime();
  const last = new Date(slots.at(-1)!).getTime();
  const missing: string[] = [];
  for (let at = first; at <= last; at += 60_000) {
    if (!slots.some((s) => new Date(s).getTime() === at)) missing.push(formatSlot(new Date(at)));
  }
  console.log(`Mốc phút không có job tick: ${missing.length ? missing.join(", ") : "không có"}`);

  for (const [queue, at] of [
    [Q.tz, expected.tzAt],
    [Q.sparseOnce, expected.sparseAt],
    [Q.sparseSkip, expected.sparseAt],
  ] as const) {
    const rows = await ticks(db, queue);
    console.log(
      `${queue}: mong đợi mốc ${formatSlot(at)}; có ${rows.length} job` +
        rows.map((r) => ` [mốc ${formatSlot(new Date(r.slot))}, trễ ${r.latency_s} s, ${r.state}]`).join(""),
    );
  }
  const tzRows = await ticks(db, Q.tz);
  if (tzRows.length !== 1 || new Date(tzRows[0]!.slot).getTime() !== expected.tzAt.getTime()) {
    failures.push("lịch tz không bắn đúng một job đúng mốc");
  }
  const onceRows = await ticks(db, Q.sparseOnce);
  if (onceRows.length !== 1 || onceRows[0]!.created_on.getTime() < expected.resumedAt.getTime()) {
    failures.push("missed once không bù đúng một job cho mốc lỡ sau khi chạy lại");
  } else {
    const lateBy = (onceRows[0]!.created_on.getTime() - expected.sparseAt.getTime()) / 1000;
    console.log(`missed once: bù 1 job lúc ${clock(onceRows[0]!.created_on)}, sau mốc ${lateBy.toFixed(1)} s, sau lúc chạy lại ${((onceRows[0]!.created_on.getTime() - expected.resumedAt.getTime()) / 1000).toFixed(1)} s`);
  }
  const skipRows = await ticks(db, Q.sparseSkip);

  console.log("\n=== Số job theo singletonKey <user>:<mốc> ===");
  const dedup = await countsByKey(db, Q.sync);
  const naive = await countsByKey(db, Q.naive);
  console.table(
    [...naive.keys()].map((key) => ({ singletonKey: key, "spike-sync-user (id cố định)": dedup.get(key) ?? 0, "naive (chỉ singletonKey)": naive.get(key) })),
  );
  const dupDedup = [...dedup.values()].filter((n) => n > 1).length;
  const dupNaive = [...naive.values()].filter((n) => n > 1).length;
  const expectedKeys = slots.length * USERS.length;
  console.log(
    `id cố định: ${dedup.size} khoá / ${[...dedup.values()].reduce((a, b) => a + b, 0)} job, khoá trùng ${dupDedup}; ` +
      `naive: ${naive.size} khoá / ${[...naive.values()].reduce((a, b) => a + b, 0)} job, khoá trùng ${dupNaive}; ` +
      `mong đợi ${expectedKeys} khoá (${slots.length} mốc × ${USERS.length} người)`,
  );
  if (dupDedup > 0) failures.push(`${dupDedup} khoá có hơn một job trong ${Q.sync}`);
  if (dedup.size !== expectedKeys) failures.push(`${Q.sync} có ${dedup.size} khoá, mong đợi ${expectedKeys}`);
  if (dupNaive === 0) failures.push("đối chứng naive không trùng: phép đo không đủ nhạy");

  console.log("\n=== Diễn biến ===");
  for (const line of events) console.log(line);
  console.log(
    `\nKết luận: ${failures.length === 0 ? "ĐẠT" : "KHÔNG ĐẠT"} — khởi động lại (SIGKILL giữa lúc gửi, SIGTERM giữa giờ) ` +
      `không sinh job trùng; missed 'skip' bỏ ${skipRows.length === 0 ? "mất" : "không mất"} mốc thưa rơi vào lúc dừng.`,
  );
  for (const failure of failures) console.log(`  - lệch: ${failure}`);
  return failures.length === 0;
}

async function main(): Promise<void> {
  const childIndex = process.argv.indexOf("--child");
  if (childIndex !== -1) {
    await runChild(process.argv[childIndex + 1] ?? "?");
    return;
  }
  const killAll = () => {
    for (const child of children) killIfRunning(child);
  };
  process.once("SIGINT", () => {
    killAll();
    process.exit(130);
  });
  const deadline = setTimeout(() => {
    console.error("[spike] quá 12 phút, dừng");
    killAll();
    process.exit(1);
  }, DEADLINE_MS);
  try {
    const ok = await runSpike();
    process.exitCode = ok ? 0 : 1;
  } finally {
    clearTimeout(deadline);
    killAll();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error: unknown) => {
    console.error("[spike] lỗi:", error instanceof Error ? error.message : error);
    for (const child of children) killIfRunning(child);
    process.exit(1);
  });
}
