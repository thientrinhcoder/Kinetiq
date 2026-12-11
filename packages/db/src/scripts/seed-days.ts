// Dữ liệu thử nhiều ngày cho một người dùng có sẵn, chỉ dùng cho database dev và QA (không bao giờ vào
// sản phẩm). Sinh xác định theo hạt giống: `daily_metrics`, `sleeps`, `hr_samples` (2 phút một mẫu, đủ
// cho Strain) và `activities`, rồi chạy `scores:recompute` của worker cho cả khoảng ngày.
// Chạy: pnpm --filter @kinetiq/db seed:days -- --email <email> --days 90 --seed 7 [--end YYYY-MM-DD]
//       [--no-recompute]
// Từ chối chạy khi NODE_ENV=production hoặc database không có tên bắt đầu bằng `kinetiq_` (bản chính
// `kinetiq` bị loại). Ghi bằng role kinetiq_app trong transaction mang `app.user_id`/`app.role` như
// `withUserContext`, nên RLS vẫn áp. Chạy lại cùng tham số ghi đè đúng các dòng cũ (upsert theo khoá tự nhiên).
// Đọc `KINETIQ_DATABASE_URL` từ `.env`; không in mật khẩu.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";

const SOURCE = "garmin";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;
const TICK_MS = 2 * 60 * 1000;
const REQUIRED_DB_PREFIX = "kinetiq_";
const MAX_DAYS = 400;

export interface SeedArgs {
  email: string;
  days: number;
  seed: number;
  /** Ngày cuối `YYYY-MM-DD` giờ Việt Nam; bỏ trống là hôm nay. */
  end: string | null;
  recompute: boolean;
}

const USAGE =
  "seed:days -- --email <email> --days <1-400> --seed <số nguyên> [--end YYYY-MM-DD] [--no-recompute]";

function isRealDate(value: string): boolean {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** Đọc tham số; ném lỗi tiếng Việt khi thiếu hoặc sai. pnpm chuyển nguyên dấu `--` vào argv nên bỏ nó đi. */
export function parseSeedArgs(argv: readonly string[]): SeedArgs {
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  const { values } = parseArgs({
    args,
    options: {
      email: { type: "string" },
      days: { type: "string" },
      seed: { type: "string" },
      end: { type: "string" },
      "no-recompute": { type: "boolean", default: false },
    },
    strict: true,
  });
  if (!values.email || !values.days || values.seed === undefined) throw new Error(`Thiếu tham số. Cách dùng: ${USAGE}`);
  const days = Number(values.days);
  if (!/^\d+$/.test(values.days) || days < 1 || days > MAX_DAYS) {
    throw new Error(`--days phải là số nguyên từ 1 tới ${MAX_DAYS}, nhận "${values.days}".`);
  }
  if (!/^-?\d+$/.test(values.seed)) throw new Error(`--seed phải là số nguyên, nhận "${values.seed}".`);
  if (values.end !== undefined && !isRealDate(values.end)) {
    throw new Error(`--end phải có dạng YYYY-MM-DD và là ngày có thật, nhận "${values.end}".`);
  }
  return {
    email: values.email,
    days,
    seed: Number(values.seed),
    end: values.end ?? null,
    recompute: !values["no-recompute"],
  };
}

/** Tên database trong chuỗi kết nối; ném lỗi khi chuỗi sai dạng (không in chuỗi vì có mật khẩu). */
export function databaseNameOf(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("KINETIQ_DATABASE_URL không phải URL hợp lệ.");
  }
  return decodeURIComponent(parsed.pathname.replace(/^\//, ""));
}

/** Từ chối khi NODE_ENV=production hoặc database không phải loại dev/QA (`kinetiq_*`). */
export function assertSeedAllowed(env: NodeJS.ProcessEnv, databaseUrl: string): string {
  if (env.NODE_ENV === "production") throw new Error("Từ chối chạy seed:days khi NODE_ENV=production.");
  const name = databaseNameOf(databaseUrl);
  if (!name.startsWith(REQUIRED_DB_PREFIX)) {
    throw new Error(`Từ chối chạy seed:days trên database "${name}": chỉ chạy trên database dev/QA tên bắt đầu bằng "${REQUIRED_DB_PREFIX}".`);
  }
  return name;
}

/** Hôm nay `YYYY-MM-DD` giờ Asia/Ho_Chi_Minh. */
export function todayInVietnam(now: Date = new Date()): string {
  return new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

const shift = (date: string, days: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Thời điểm UTC của `minutes` phút kể từ 00:00 giờ Việt Nam của `date` (có thể âm hoặc quá 1440). */
const vnInstant = (date: string, minutes: number): Date => new Date(Date.parse(`${date}T00:00:00Z`) + minutes * 60_000 - VN_OFFSET_MS);

/** mulberry32: bộ sinh số giả ngẫu nhiên xác định theo hạt giống. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

interface SeedSleep {
  date: string;
  start: Date;
  end: Date;
  asleepSeconds: number;
  deepSeconds: number;
  lightSeconds: number;
  remSeconds: number;
  awakeSeconds: number;
  awakeCount: number;
  respirationBrpm: number;
  spo2Pct: number;
}
interface SeedMetric {
  date: string;
  hrvMs: number;
  restingHr: number;
  minHr: number;
  maxHr: number;
  steps: number;
  moderateMin: number;
  vigorousMin: number;
  stress: number;
}
interface SeedActivity {
  sourceId: string;
  type: string;
  name: string;
  start: Date;
  durationSeconds: number;
  distanceM: number | null;
  avgHr: number;
  maxHr: number;
  zones: [number, number, number, number, number];
}
export interface SeedData {
  from: string;
  to: string;
  metrics: SeedMetric[];
  sleeps: SeedSleep[];
  activities: SeedActivity[];
  hr: { ts: Date[]; bpm: number[] };
}

const ACTIVITY_TYPES = [
  { type: "running", name: "Chạy bộ", weight: 0.4, hr: 152, minutes: [30, 65], zones: [0.05, 0.2, 0.4, 0.28, 0.07], pace: 160 },
  { type: "cycling", name: "Đạp xe", weight: 0.2, hr: 138, minutes: [45, 90], zones: [0.1, 0.35, 0.4, 0.13, 0.02], pace: 330 },
  { type: "strength_training", name: "Tập tạ", weight: 0.25, hr: 118, minutes: [40, 60], zones: [0.2, 0.45, 0.25, 0.1, 0], pace: 0 },
  { type: "walking", name: "Đi bộ", weight: 0.15, hr: 100, minutes: [30, 60], zones: [0.5, 0.45, 0.05, 0, 0], pace: 85 },
] as const;

/**
 * Sinh `days` ngày kết thúc ở `end` (giờ Việt Nam). Cùng `seed`, `days`, `end` cho cùng dữ liệu; mẫu nhịp
 * tim và buổi tập sau `now` bị bỏ để hôm nay không có dữ liệu của tương lai.
 */
export function generateSeedData(days: number, seed: number, end: string, now: Date = new Date()): SeedData {
  const rng = createRng(seed);
  const gauss = (): number => {
    const u = Math.max(rng(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const from = shift(end, -(days - 1));

  // Giấc ngủ của ngày thức dậy `date`; đêm thêm cho ngày end + 1 chỉ để biết giờ đi ngủ tối nay.
  const sleepFor = (date: string, i: number): SeedSleep => {
    const bedMinutes = -(1440 - (22 * 60 + 40)) + Math.round(gauss() * 35); // 22:40 của đêm trước
    const asleepMin = clamp(7.2 * 60 + gauss() * 36 + 12 * Math.sin(i / 5), 5.5 * 60, 9 * 60);
    const awakeMin = clamp(35 + gauss() * 8, 15, 70);
    const asleepSeconds = Math.round(asleepMin * 60);
    const start = vnInstant(date, bedMinutes);
    const deep = Math.round(asleepSeconds * clamp(0.18 + gauss() * 0.02, 0.1, 0.28));
    const rem = Math.round(asleepSeconds * clamp(0.22 + gauss() * 0.02, 0.12, 0.3));
    return {
      date,
      start,
      end: new Date(start.getTime() + (asleepSeconds + Math.round(awakeMin * 60)) * 1000),
      asleepSeconds,
      deepSeconds: deep,
      remSeconds: rem,
      lightSeconds: asleepSeconds - deep - rem,
      awakeSeconds: Math.round(awakeMin * 60),
      awakeCount: clamp(Math.round(2 + gauss()), 0, 8),
      respirationBrpm: Math.round((14.4 + gauss() * 0.4) * 10) / 10,
      spo2Pct: Math.round((95.5 + gauss() * 0.6) * 10) / 10,
    };
  };

  const metrics: SeedMetric[] = [];
  const sleeps: SeedSleep[] = [];
  const activities: SeedActivity[] = [];
  const nowMs = now.getTime();
  for (let i = 0; i < days; i += 1) {
    const date = shift(from, i);
    sleeps.push(sleepFor(date, i));
    const restingHr = Math.round(clamp(54 - 1.5 * Math.sin(i / 6) + gauss() * 1.2, 40, 80));
    const trained = rng() < 0.55;
    metrics.push({
      date,
      hrvMs: Math.round(clamp(56 + 5 * Math.sin(i / 6) + gauss() * 3, 25, 110) * 10) / 10,
      restingHr,
      minHr: restingHr - 6,
      maxHr: 0,
      steps: Math.round(clamp(8200 + gauss() * 2600 + (trained ? 3000 : 0), 1500, 25000)),
      moderateMin: Math.round(clamp(20 + gauss() * 8, 0, 120)),
      vigorousMin: trained ? Math.round(clamp(25 + gauss() * 10, 0, 120)) : 0,
      stress: Math.round(clamp(32 + gauss() * 6, 5, 90)),
    });
    if (!trained) continue;
    const pick = rng();
    let acc = 0;
    const kind = ACTIVITY_TYPES.find((k) => (acc += k.weight) >= pick) ?? ACTIVITY_TYPES[0];
    const durationMin = Math.round(kind.minutes[0] + rng() * (kind.minutes[1] - kind.minutes[0]));
    const startMinutes = rng() < 0.6 ? 6 * 60 + Math.round(rng() * 90) : 17 * 60 + 30 + Math.round(rng() * 60);
    const start = vnInstant(date, startMinutes);
    if (start.getTime() > nowMs) continue;
    const durationSeconds = durationMin * 60;
    const avgHr = Math.round(kind.hr + gauss() * 4);
    activities.push({
      sourceId: `seed-${seed}-${date}`,
      type: kind.type,
      name: `${kind.name} buổi ${startMinutes < 12 * 60 ? "sáng" : "chiều"}`,
      start,
      durationSeconds,
      distanceM: kind.pace === 0 ? null : Math.round(durationMin * kind.pace),
      avgHr,
      maxHr: avgHr + 22,
      zones: kind.zones.map((share) => Math.round(share * durationSeconds)) as SeedActivity["zones"],
    });
  }
  const nextBedtime = sleepFor(shift(end, 1), days).start;

  // Nhịp tim 2 phút một mẫu cho cả `[from, end + 1)`: ngủ thấp, thức theo nhịp ngày đêm, tập theo buổi.
  const ts: Date[] = [];
  const bpm: number[] = [];
  const first = vnInstant(from, 0).getTime();
  const last = vnInstant(shift(end, 1), 0).getTime();
  let sleepIdx = 0;
  const restingByDate = new Map(metrics.map((m) => [m.date, m.restingHr]));
  for (let t = first; t < last; t += TICK_MS) {
    if (t > nowMs) break;
    const date = new Date(t + VN_OFFSET_MS).toISOString().slice(0, 10);
    while (sleepIdx < sleeps.length - 1 && t >= sleeps[sleepIdx]!.end.getTime()) sleepIdx += 1;
    const current = sleeps[sleepIdx]!;
    const asleep =
      (t >= current.start.getTime() && t < current.end.getTime()) ||
      (sleepIdx === sleeps.length - 1 && t >= nextBedtime.getTime());
    const rest = restingByDate.get(date) ?? 54;
    const act = activities.find((a) => t >= a.start.getTime() && t < a.start.getTime() + a.durationSeconds * 1000);
    let value: number;
    if (act) {
      const frac = (t - act.start.getTime()) / (act.durationSeconds * 1000);
      value = rest + 20 + (act.avgHr - rest - 20) * clamp(frac * 6, 0, 1) + gauss() * 5;
    } else if (asleep) {
      value = rest - 3 + gauss() * 2;
    } else {
      const hour = ((t + VN_OFFSET_MS) % DAY_MS) / 3_600_000;
      value = rest + 12 + 8 * Math.sin(((hour - 8) / 24) * 2 * Math.PI) + gauss() * 4;
    }
    ts.push(new Date(t));
    bpm.push(Math.round(clamp(value, 38, 190)));
  }
  for (const m of metrics) {
    const lo = vnInstant(m.date, 0).getTime();
    let max = 0;
    for (let i = 0; i < ts.length; i += 1) {
      const t = ts[i]!.getTime();
      if (t >= lo && t < lo + DAY_MS) max = Math.max(max, bpm[i]!);
    }
    m.maxHr = max || m.restingHr + 40;
  }
  return { from, to: end, metrics, sleeps, activities, hr: { ts, bpm } };
}

const CHUNK = 5000;

async function write(client: pg.PoolClient, userId: string, data: SeedData): Promise<void> {
  for (const m of data.metrics) {
    await client.query(
      `insert into daily_metrics (user_id, source, metric_date, hrv_night_avg_ms, resting_hr_bpm, min_hr_bpm, max_hr_bpm,
         steps, intensity_minutes_moderate, intensity_minutes_vigorous, stress_avg)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       on conflict (user_id, source, metric_date) do update set
         hrv_night_avg_ms = excluded.hrv_night_avg_ms, resting_hr_bpm = excluded.resting_hr_bpm,
         min_hr_bpm = excluded.min_hr_bpm, max_hr_bpm = excluded.max_hr_bpm, steps = excluded.steps,
         intensity_minutes_moderate = excluded.intensity_minutes_moderate,
         intensity_minutes_vigorous = excluded.intensity_minutes_vigorous, stress_avg = excluded.stress_avg,
         updated_at = now()`,
      [userId, SOURCE, m.date, m.hrvMs, m.restingHr, m.minHr, m.maxHr, m.steps, m.moderateMin, m.vigorousMin, m.stress],
    );
  }
  for (const s of data.sleeps) {
    await client.query(
      `insert into sleeps (user_id, source, sleep_date, sleep_start, sleep_end, asleep_seconds, deep_seconds, light_seconds,
         rem_seconds, awake_seconds, awake_count, avg_respiration_brpm, avg_spo2_pct)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       on conflict (user_id, source, sleep_date) do update set
         sleep_start = excluded.sleep_start, sleep_end = excluded.sleep_end, asleep_seconds = excluded.asleep_seconds,
         deep_seconds = excluded.deep_seconds, light_seconds = excluded.light_seconds, rem_seconds = excluded.rem_seconds,
         awake_seconds = excluded.awake_seconds, awake_count = excluded.awake_count,
         avg_respiration_brpm = excluded.avg_respiration_brpm, avg_spo2_pct = excluded.avg_spo2_pct, updated_at = now()`,
      [userId, SOURCE, s.date, s.start, s.end, s.asleepSeconds, s.deepSeconds, s.lightSeconds, s.remSeconds, s.awakeSeconds, s.awakeCount, s.respirationBrpm, s.spo2Pct],
    );
  }
  for (const a of data.activities) {
    await client.query(
      `insert into activities (user_id, source, source_activity_id, activity_type, name, start_at, duration_seconds, distance_m,
         avg_hr_bpm, max_hr_bpm, hr_zone_1_seconds, hr_zone_2_seconds, hr_zone_3_seconds, hr_zone_4_seconds, hr_zone_5_seconds)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
       on conflict (user_id, source, source_activity_id) do update set
         activity_type = excluded.activity_type, name = excluded.name, start_at = excluded.start_at,
         duration_seconds = excluded.duration_seconds, distance_m = excluded.distance_m, avg_hr_bpm = excluded.avg_hr_bpm,
         max_hr_bpm = excluded.max_hr_bpm, hr_zone_1_seconds = excluded.hr_zone_1_seconds,
         hr_zone_2_seconds = excluded.hr_zone_2_seconds, hr_zone_3_seconds = excluded.hr_zone_3_seconds,
         hr_zone_4_seconds = excluded.hr_zone_4_seconds, hr_zone_5_seconds = excluded.hr_zone_5_seconds, updated_at = now()`,
      [userId, SOURCE, a.sourceId, a.type, a.name, a.start, a.durationSeconds, a.distanceM, a.avgHr, a.maxHr, ...a.zones],
    );
  }
  for (let i = 0; i < data.hr.ts.length; i += CHUNK) {
    await client.query(
      `insert into hr_samples (user_id, source, ts, bpm)
       select $1, $2, t, b from unnest($3::timestamptz[], $4::int[]) as x(t, b)
       on conflict (user_id, source, ts) do update set bpm = excluded.bpm, updated_at = now()`,
      [userId, SOURCE, data.hr.ts.slice(i, i + CHUNK), data.hr.bpm.slice(i, i + CHUNK)],
    );
  }
}

async function main(): Promise<number> {
  const args = parseSeedArgs(process.argv.slice(2));
  const url = process.env.KINETIQ_DATABASE_URL?.trim();
  if (!url) throw new Error("Thiếu KINETIQ_DATABASE_URL (role kinetiq_app); xem .env.example.");
  const database = assertSeedAllowed(process.env, url);
  const end = args.end ?? todayInVietnam();
  const data = generateSeedData(args.days, args.seed, end);

  const pool = new pg.Pool({ connectionString: url });
  try {
    const found = await pool.query<{ id: string }>(`select id from "user" where email = $1`, [args.email]);
    const userId = found.rows[0]?.id;
    if (!userId) throw new Error(`Không có người dùng với email "${args.email}" trong database ${database}.`);

    const client = await pool.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('app.user_id', $1, true), set_config('app.role', 'member', true)", [userId]);
      await write(client, userId, data);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    console.log(
      `Đã ghi ${data.metrics.length} daily_metrics, ${data.sleeps.length} sleeps, ${data.activities.length} activities, ` +
        `${data.hr.ts.length} hr_samples (${data.from} → ${data.to}) vào ${database}.`,
    );

    if (!args.recompute) return 0;
    const root = fileURLToPath(new URL("../../../../", import.meta.url));
    const run = spawnSync(
      "pnpm",
      ["--filter", "@kinetiq/worker", "scores:recompute", "--", "--user", userId, "--from", data.from, "--to", data.to],
      { cwd: root, stdio: "inherit", env: process.env },
    );
    return run.status ?? 1;
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (err: unknown) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    },
  );
}
