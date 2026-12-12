// Dữ liệu thử nhiều ngày cho một người dùng có sẵn, chỉ dùng cho database dev và QA (không bao giờ vào
// sản phẩm). Sinh xác định theo hạt giống: `daily_metrics`, `sleeps`, `hr_samples` (2 phút một mẫu, đủ
// cho Strain) và `activities`, cùng các chỉ số mở rộng (cột mới của `daily_metrics`, `sleeps`; bảng
// `day_series`, `activity_details`, `fitness_metrics`, `body_measurements`, `cycle_days`), rồi chạy
// `scores:recompute` của worker cho cả khoảng ngày. Chỉ số mở rộng dùng bộ sinh số riêng nên dữ liệu cũ
// của cùng hạt giống không đổi.
// Chạy: pnpm --filter @kinetiq/db seed:days -- --email <email> --days 90 --seed 7 [--end YYYY-MM-DD]
//       [--no-recompute]
// Từ chối chạy khi NODE_ENV=production hoặc database không có tên bắt đầu bằng `kinetiq_` (bản chính
// `kinetiq` bị loại). Ghi bằng role kinetiq_app trong transaction mang `app.user_id`/`app.role` như
// `withUserContext`, nên RLS vẫn áp. Chạy lại cùng tham số ghi đè đúng các dòng cũ (upsert theo khoá tự nhiên).
// Đọc `KINETIQ_DATABASE_URL` từ `.env`; không in mật khẩu.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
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

// --- chỉ số mở rộng ---------------------------------------------------------------------------

type Row = Record<string, unknown>;
type SeriesPoint = [number, number | null];

export interface SeedExtended {
  /** Cột mở rộng của `daily_metrics` theo ngày, tên cột snake_case. */
  daily: Map<string, Row>;
  /** Cột mở rộng của `sleeps` theo ngày thức dậy. */
  sleeps: Map<string, Row>;
  daySeries: Array<{ metric_date: string; kind: "hrv" | "body_battery" | "spo2" | "nap"; points: SeriesPoint[] }>;
  activityDetails: Row[];
  /** Bản thô `splitSummaries` của từng buổi tập; `sourceActivityId` nối với dòng `activity_details`. */
  rawPayloads: Array<Row & { date: string; sourceActivityId: string }>;
  fitness: Row[];
  body: Row[];
  cycle: Row[];
}

/** Hạt giống riêng của chỉ số mở rộng, để thêm số mới không làm đổi chuỗi ngẫu nhiên của dữ liệu cũ. */
const EXTENDED_SEED_SALT = 0x5eed_e5e5;
/** Hạt giống riêng của giấc ngủ trưa, tách khỏi chuỗi của các chỉ số khác. */
const NAP_SEED_SALT = 0x4e_a9_5e_ed;
/** Xác suất có một giấc ngủ trưa trong ngày. */
const NAP_CHANCE = 0.3;

/** UUID xác định từ khoá: cùng khoá cho cùng mã, để chạy lại seed không tạo dòng `raw_payloads` mới. */
export function uuidFrom(key: string): string {
  const hex = createHash("sha256").update(key).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
const CYCLE_ANCHOR = "2026-10-03";
const CYCLE_LENGTH = 28;
const round1 = (v: number): number => Math.round(v * 10) / 10;
const minuteOf = (date: string, instant: Date): number => Math.round((instant.getTime() - vnInstant(date, 0).getTime()) / 60_000);
const daysBetween = (a: string, b: string): number => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY_MS);

function cyclePhase(day: number): string {
  if (day <= 5) return "menstrual";
  if (day < 12) return "follicular";
  if (day < 18) return "ovulation";
  return "luteal";
}

/**
 * Chỉ số mở rộng suy từ dữ liệu cơ bản: Body Battery nạp khi ngủ và tiêu khi thức hay tập, stress theo
 * mức, SpO2, nhu cầu ngủ, chi tiết buổi tập (Training Effect, tải, guồng chân, công suất đạp xe, hiệp
 * tạ), VO2 max sau buổi chạy hay đạp xe, cân nặng mỗi ba ngày, chu kỳ 28 ngày. Điểm chuỗi sau `now` bị bỏ.
 */
export function generateExtendedSeed(data: SeedData, seed: number, now: Date = new Date()): SeedExtended {
  const rng = createRng(seed ^ EXTENDED_SEED_SALT);
  const gauss = (): number => {
    const u = Math.max(rng(), 1e-9);
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const nowMs = now.getTime();
  const out: SeedExtended = {
    daily: new Map(),
    sleeps: new Map(),
    daySeries: [],
    activityDetails: [],
    rawPayloads: [],
    fitness: [],
    body: [],
    cycle: [],
  };
  const napRng = createRng(seed ^ NAP_SEED_SALT);
  const sleepByDate = new Map(data.sleeps.map((s) => [s.date, s]));
  const restingWindow: number[] = [];
  const hrvWindow: number[] = [];
  let battery = 45;

  for (const m of data.metrics) {
    const sleep = sleepByDate.get(m.date)!;
    const dayActivities = data.activities.filter((a) => a.start.getTime() >= vnInstant(m.date, 0).getTime() && a.start.getTime() < vnInstant(m.date, 1440).getTime());
    restingWindow.push(m.restingHr);
    hrvWindow.push(m.hrvMs);
    if (restingWindow.length > 7) restingWindow.shift();
    if (hrvWindow.length > 7) hrvWindow.shift();

    // Body Battery 15 phút một điểm: ngủ nạp theo HRV, thức tiêu dần, buổi tập tiêu nhanh.
    const points: SeriesPoint[] = [];
    let charged = 0;
    let drained = 0;
    let max = 0;
    let min = 100;
    let latest: number | null = null;
    const nextSleep = sleepByDate.get(shift(m.date, 1));
    for (let minute = 0; minute < 1440; minute += 15) {
      const t = vnInstant(m.date, minute).getTime();
      if (t > nowMs) break;
      const asleep =
        (t >= sleep.start.getTime() && t < sleep.end.getTime()) ||
        (nextSleep !== undefined && t >= nextSleep.start.getTime() && t < nextSleep.end.getTime());
      const training = dayActivities.some((a) => t >= a.start.getTime() && t < a.start.getTime() + a.durationSeconds * 1000);
      const delta = asleep ? (m.hrvMs / 56) * 1.6 : training ? -2.5 : -0.7;
      const next = clamp(battery + delta, 5, 100);
      if (next > battery) charged += next - battery;
      else drained += battery - next;
      battery = next;
      const level = Math.round(battery);
      points.push([minute, level]);
      max = Math.max(max, level);
      min = Math.min(min, level);
      latest = level;
    }
    if (points.length > 0) out.daySeries.push({ metric_date: m.date, kind: "body_battery", points });

    const sleepMinutes = sleep.asleepSeconds / 60;
    const hrvPoints: SeriesPoint[] = [];
    for (let t = sleep.start.getTime(); t < sleep.end.getTime(); t += 5 * 60_000) {
      hrvPoints.push([minuteOf(m.date, new Date(t)), Math.round(clamp(m.hrvMs + gauss() * 6, 15, 140))]);
    }
    out.daySeries.push({ metric_date: m.date, kind: "hrv", points: hrvPoints });
    const spo2Points: SeriesPoint[] = [];
    for (let t = sleep.start.getTime(); t < sleep.end.getTime(); t += 60 * 60_000) {
      spo2Points.push([minuteOf(m.date, new Date(t)), Math.round(clamp(sleep.spo2Pct + gauss() * 1.2, 85, 100))]);
    }
    out.daySeries.push({ metric_date: m.date, kind: "spo2", points: spo2Points });

    // Giấc ngủ trưa: `day_series` loại `nap` gồm `[phút bắt đầu, phút kết thúc]` theo 00:00 giờ Việt Nam;
    // `sleeps.nap_seconds` bằng tổng các giấc (0 khi không có giấc nào). Chỉ ghi giấc đã xảy ra trước `now`.
    const naps: SeriesPoint[] = [];
    if (napRng() < NAP_CHANCE) {
      const startMin = 13 * 60 + Math.round(napRng() * 90);
      const endMin = startMin + 20 + Math.round(napRng() * 20);
      if (vnInstant(m.date, endMin).getTime() <= nowMs) naps.push([startMin, endMin]);
    }
    const napSeconds = naps.reduce((sum, [s, e]) => sum + ((e ?? s) - s) * 60, 0);
    if (naps.length > 0) out.daySeries.push({ metric_date: m.date, kind: "nap", points: naps });

    // Stress theo mức trên phần thức của ngày (giây); phần không phân loại nhỏ.
    const awakeSeconds = Math.max(0, DAY_MS / 1000 - sleep.asleepSeconds - sleep.awakeSeconds);
    const activitySeconds = dayActivities.reduce((sum, a) => sum + a.durationSeconds, 0);
    const restShare = clamp(0.42 - (m.stress - 32) / 100 + gauss() * 0.03, 0.15, 0.7);
    const highShare = clamp(0.05 + (m.stress - 32) / 200, 0.01, 0.2);
    const mediumShare = clamp(0.15 + gauss() * 0.02, 0.05, 0.3);
    const uncategorized = Math.round(awakeSeconds * 0.03);
    const categorized = Math.max(0, awakeSeconds - activitySeconds - uncategorized);
    const rest = Math.round(categorized * restShare);
    const high = Math.round(categorized * highShare);
    const medium = Math.round(categorized * mediumShare);
    const low = Math.max(0, categorized - rest - high - medium);
    const kcalResting = Math.round(1650 + gauss() * 20);
    const kcalActive = Math.round(m.steps * 0.04 + dayActivities.reduce((sum, a) => sum + a.durationSeconds / 60 * 9, 0));
    const respAvg = round1(sleep.respirationBrpm + 0.6);
    const spo2Avg = round1(sleep.spo2Pct + 0.4);
    const hrvWeekly = round1(hrvWindow.reduce((a, b) => a + b, 0) / hrvWindow.length);
    const need = Math.round(clamp(480 + (m.stress - 32) * 1.5 + gauss() * 8, 420, 560));
    out.daily.set(m.date, {
      steps_goal: 8000,
      distance_m: Math.round(m.steps * 0.78),
      floors_up: Math.round(clamp(8 + gauss() * 3, 0, 30)),
      floors_down: Math.round(clamp(7 + gauss() * 3, 0, 30)),
      kcal_active: kcalActive,
      kcal_resting: kcalResting,
      kcal_total: kcalActive + kcalResting,
      intensity_minutes_goal: 150,
      water_ml: Math.round(clamp(1900 + gauss() * 350, 600, 4000) / 50) * 50,
      water_goal_ml: 2400,
      stress_max: Math.round(clamp(m.stress + 45 + gauss() * 8, m.stress, 99)),
      stress_rest_seconds: rest,
      stress_low_seconds: low,
      stress_medium_seconds: medium,
      stress_high_seconds: high,
      stress_activity_seconds: activitySeconds,
      stress_uncategorized_seconds: uncategorized,
      stress_qualifier: m.stress < 26 ? "CALM" : m.stress < 51 ? "BALANCED" : "STRESSFUL",
      body_battery_max: points.length > 0 ? max : null,
      body_battery_min: points.length > 0 ? min : null,
      body_battery_latest: latest,
      body_battery_charged: points.length > 0 ? Math.round(charged) : null,
      body_battery_drained: points.length > 0 ? Math.round(drained) : null,
      body_battery_events: [
        { type: "SLEEP", startAt: sleep.start.toISOString(), durationSec: Math.round((sleep.end.getTime() - sleep.start.getTime()) / 1000), impact: Math.round((sleepMinutes / 5) * (m.hrvMs / 56) * 0.73) },
        ...dayActivities
          .filter((a) => a.start.getTime() <= nowMs)
          .map((a) => ({ type: "ACTIVITY", startAt: a.start.toISOString(), durationSec: a.durationSeconds, impact: -Math.round(a.durationSeconds / 60 / 6) })),
      ],
      resp_avg_brpm: respAvg,
      resp_min_brpm: round1(respAvg - 4.5),
      resp_max_brpm: round1(respAvg + 7),
      resting_hr_7d_bpm: Math.round(restingWindow.reduce((a, b) => a + b, 0) / restingWindow.length),
      abnormal_hr_threshold_bpm: 120,
      hrv_night_5min_high_ms: round1(m.hrvMs * 1.35),
      hrv_weekly_avg_ms: hrvWeekly,
      hrv_baseline_low_upper_ms: 46,
      hrv_baseline_balanced_low_ms: 49,
      hrv_baseline_balanced_upper_ms: 64,
      hrv_status: hrvWeekly < 49 ? "UNBALANCED" : hrvWeekly > 64 ? "UNBALANCED" : "BALANCED",
      spo2_avg_pct: spo2Avg,
      spo2_min_pct: Math.round(spo2Avg - 5),
      spo2_latest_pct: Math.round(spo2Avg),
      spo2_sleep_avg_pct: sleep.spo2Pct,
      spo2_avg_7d_pct: round1(spo2Avg - 0.1),
      sleep_need_baseline_min: 480,
      sleep_need_actual_min: need,
      sleep_need_next_min: Math.round(clamp(need + (480 - sleepMinutes) * 0.3, 420, 600)),
      bedtime_window_start_min: 22 * 60 + 15,
      bedtime_window_end_min: 23 * 60 + 15,
      circadian_window_start_min: 22 * 60 + 40,
      circadian_window_midpoint_min: 2 * 60 + 40,
      circadian_window_end_min: 6 * 60 + 40,
      circadian_last_midpoint_min: ((minuteOf(m.date, sleep.start) + minuteOf(m.date, sleep.end)) / 2 + 1440) % 1440 | 0,
      circadian_status: "ALIGNED",
    });
    out.sleeps.set(m.date, {
      unmeasurable_seconds: 0,
      nap_seconds: napSeconds,
      avg_hr_bpm: m.restingHr + 2,
      min_respiration_brpm: round1(sleep.respirationBrpm - 4),
      max_respiration_brpm: round1(sleep.respirationBrpm + 4.5),
      min_spo2_pct: Math.round(sleep.spo2Pct - 6),
      max_spo2_pct: Math.min(100, Math.round(sleep.spo2Pct + 3)),
      spo2_avg_hr_bpm: m.restingHr + 1,
      avg_stress: Math.round(clamp(15 + gauss() * 4, 5, 40)),
      deep_pct: Math.round((sleep.deepSeconds / sleep.asleepSeconds) * 100),
      light_pct: Math.round((sleep.lightSeconds / sleep.asleepSeconds) * 100),
      rem_pct: Math.round((sleep.remSeconds / sleep.asleepSeconds) * 100),
    });

    // Cân mỗi ba ngày lúc 06:30; khối lượng đã đổi sang kg như sau chuẩn hoá.
    const index = daysBetween(data.from, m.date);
    if (index % 3 === 0 && vnInstant(m.date, 390).getTime() <= nowMs) {
      const weight = round1(68.4 - index * 0.01 + gauss() * 0.3);
      out.body.push({
        measure_date: m.date,
        measured_at: vnInstant(m.date, 390),
        weight_kg: weight,
        bmi: round1(weight / (1.72 * 1.72)),
        body_fat_pct: round1(18.5 + gauss() * 0.3),
        body_water_pct: round1(56.2 + gauss() * 0.3),
        bone_mass_kg: 3.1,
        muscle_mass_kg: round1(30.8 + gauss() * 0.2),
        visceral_fat: null,
        metabolic_age: null,
        physique_rating: null,
      });
    }

    const offset = ((daysBetween(CYCLE_ANCHOR, m.date) % CYCLE_LENGTH) + CYCLE_LENGTH) % CYCLE_LENGTH;
    out.cycle.push({
      cycle_date: m.date,
      phase: cyclePhase(offset + 1),
      day_in_cycle: offset + 1,
      cycle_start: shift(m.date, -offset),
      predicted: m.date > todayInVietnam(now),
    });

    if (index % 7 === 6) {
      out.fitness.push({
        metric_date: m.date,
        fitness_age: round1(31 - index / 90 + gauss() * 0.2),
        fitness_age_previous: round1(31.2 - index / 90),
        chronological_age: 34,
        fitness_age_bmi: round1(68.4 / (1.72 * 1.72)),
        fitness_age_rhr_bpm: m.restingHr,
        vigorous_days_avg: round1(clamp(3 + gauss() * 0.5, 0, 7)),
        vigorous_minutes_avg: Math.round(clamp(110 + gauss() * 20, 0, 400)),
      });
    }
  }

  let vo2 = 50.5;
  for (const a of data.activities) {
    const date = new Date(a.start.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
    const minutes = a.durationSeconds / 60;
    const aerobic = round1(clamp(1.5 + (a.avgHr - 100) / 25 + gauss() * 0.3, 0, 5));
    const running = a.type === "running";
    const cycling = a.type === "cycling";
    const strength = a.type === "strength_training";
    const splits: Row[] = [];
    if (a.distanceM !== null && a.distanceM > 0) {
      const speed = a.distanceM / a.durationSeconds;
      for (let done = 0, i = 0; done < a.distanceM; done += 1000, i += 1) {
        const distance = Math.min(1000, a.distanceM - done);
        splits.push({
          type: "INTERVAL_ACTIVE",
          durationSec: Math.round(distance / (speed * (1 + gauss() * 0.03))),
          distanceM: distance,
          avgSpeedMps: round1(speed * 100) / 100,
          avgHr: Math.round(a.avgHr - 6 + i),
          maxHr: Math.round(a.avgHr + 4 + i),
          avgPowerW: cycling ? Math.round(185 + gauss() * 12) : null,
          avgCadence: running ? Math.round(170 + gauss() * 3) : null,
          elevationGainM: Math.round(clamp(6 + gauss() * 4, 0, 40)),
          kcal: Math.round(distance / 1000 * (running ? 68 : 26)),
        });
      }
    }
    // Bản thô kiểu Garmin: dòng tổng `INTERVAL_ACTIVE` (API bỏ) và một dòng theo loại đoạn.
    const speedMps = a.distanceM ? a.distanceM / a.durationSeconds : null;
    const splitType = running ? "RWD_RUN" : cycling ? "RWD_RIDE" : strength ? "RWD_STAND" : "RWD_WALK";
    const splitCommon = {
      duration: a.durationSeconds,
      movingDuration: Math.round(a.durationSeconds * 0.97),
      distance: a.distanceM,
      averageSpeed: speedMps === null ? null : round1(speedMps * 100) / 100,
      maxSpeed: speedMps === null ? null : round1(speedMps * 140) / 100,
      averageHR: a.avgHr,
      maxHR: a.maxHr,
      calories: Math.round(minutes * 9),
    };
    const splitSummaries = [
      { splitType: "INTERVAL_ACTIVE", noOfSplits: 1, ...splitCommon },
      {
        splitType,
        noOfSplits: Math.max(1, splits.length),
        ...splitCommon,
        averagePower: cycling ? 185 : null,
        averageRunCadence: running ? 170 : null,
        elevationGain: a.distanceM ? 40 : null,
        elevationLoss: a.distanceM ? 38 : null,
      },
    ];
    const rawPayload = { activityId: a.sourceId, splitSummaries };
    out.rawPayloads.push({
      sourceActivityId: a.sourceId,
      date,
      window_start: date,
      window_end: date,
      payload: rawPayload,
      payload_hash: createHash("sha256").update(JSON.stringify(rawPayload)).digest("hex"),
      fetched_at: a.start,
    });
    out.activityDetails.push({
      source_activity_id: a.sourceId,
      start_at: a.start,
      detail_fetched: true,
      is_pr: false,
      lap_count: Math.max(1, splits.length),
      moving_seconds: Math.round(a.durationSeconds * 0.97),
      elapsed_seconds: a.durationSeconds + 60,
      speed_avg_mps: a.distanceM ? round1((a.distanceM / a.durationSeconds) * 100) / 100 : null,
      speed_max_mps: a.distanceM ? round1((a.distanceM / a.durationSeconds) * 140) / 100 : null,
      gap_mps: running && a.distanceM ? round1((a.distanceM / a.durationSeconds) * 102) / 100 : null,
      hr_min_bpm: Math.round(a.avgHr - 45),
      power_avg_w: cycling ? Math.round(185 + gauss() * 10) : null,
      power_max_w: cycling ? Math.round(520 + gauss() * 40) : null,
      power_norm_w: cycling ? Math.round(198 + gauss() * 10) : null,
      ...Object.fromEntries(
        [0.1, 0.3, 0.35, 0.2, 0.05].map((share, i) => [`power_zone_${i + 1}_seconds`, cycling ? Math.round(share * a.durationSeconds) : null]),
      ),
      cadence_avg_spm: running ? round1(170 + gauss() * 3) : null,
      cadence_max_spm: running ? Math.round(186 + gauss() * 3) : null,
      ground_contact_ms: running ? round1(245 + gauss() * 6) : null,
      vertical_oscillation_cm: running ? round1(8.7 + gauss() * 0.3) : null,
      vertical_ratio_pct: running ? round1(7.9 + gauss() * 0.3) : null,
      stride_length_cm: running ? round1(106 + gauss() * 3) : null,
      elevation_gain_m: a.distanceM ? Math.round(clamp(40 + gauss() * 15, 0, 400)) : null,
      elevation_loss_m: a.distanceM ? Math.round(clamp(38 + gauss() * 15, 0, 400)) : null,
      elevation_min_m: a.distanceM ? 6 : null,
      elevation_max_m: a.distanceM ? Math.round(22 + gauss() * 4) : null,
      te_aerobic: aerobic,
      te_anaerobic: round1(clamp(0.6 + gauss() * 0.4, 0, 5)),
      te_label: aerobic >= 3.5 ? "THRESHOLD" : aerobic >= 2.5 ? "TEMPO" : aerobic >= 1.5 ? "AEROBIC_BASE" : "RECOVERY",
      vendor_load: round1(clamp(minutes * (a.avgHr - 90) / 30 + gauss() * 8, 5, 400)),
      kcal: Math.round(minutes * 9),
      kcal_bmr: Math.round(minutes * 1.15),
      intensity_minutes_moderate: Math.round(minutes * 0.3),
      intensity_minutes_vigorous: Math.round(minutes * (a.avgHr > 140 ? 0.6 : 0.2)),
      body_battery_delta: -Math.round(minutes / 6),
      water_loss_ml: Math.round(minutes * 14),
      stamina_begin_pct: running || cycling ? 100 : null,
      stamina_end_pct: running || cycling ? Math.round(clamp(100 - minutes * 0.5, 30, 100)) : null,
      stamina_min_pct: running || cycling ? Math.round(clamp(98 - minutes * 0.5, 25, 100)) : null,
      impact_load: running ? round1(minutes * 2.1) : null,
      temp_avg_c: round1(27 + gauss()),
      temp_min_c: 25,
      temp_max_c: 30,
      recovery_hr_bpm: Math.round(a.avgHr - 20),
      rpe: Math.round(clamp(40 + aerobic * 10, 10, 100) / 10) * 10,
      feel: 50,
      compliance_pct: null,
      total_sets: strength ? 12 : null,
      total_reps: strength ? 104 : null,
      splits,
      best_splits: running && a.distanceM && a.distanceM >= 1000 ? [{ distanceM: 1000, durationSec: Math.round(1000 / ((a.distanceM / a.durationSeconds) * 1.06)) }] : [],
      strength_sets: strength
        ? [
            { category: "BENCH_PRESS", subCategory: "BARBELL_BENCH_PRESS", sets: 4, reps: 32, maxWeightKg: 60, volumeKg: 1740 },
            { category: "SQUAT", subCategory: "BARBELL_BACK_SQUAT", sets: 4, reps: 36, maxWeightKg: 80, volumeKg: 2640 },
            { category: "ROW", subCategory: "BENT_OVER_ROW", sets: 4, reps: 36, maxWeightKg: 50, volumeKg: 1620 },
          ]
        : [],
    });
    if (running || cycling) {
      vo2 = round1(clamp(vo2 + gauss() * 0.2 + 0.02, 40, 65));
      const existing = out.fitness.find((f) => f.metric_date === date);
      const values = running ? { vo2max: vo2 } : { vo2max_cycling: round1(vo2 - 3) };
      if (existing) Object.assign(existing, values);
      else out.fitness.push({ metric_date: date, ...values });
    }
  }
  return out;
}

const CHUNK = 5000;

/** Upsert một dòng theo khoá chống trùng; tên bảng và cột là hằng của mã, giá trị truyền tham số. */
async function upsertRow(client: pg.PoolClient, table: string, keys: readonly string[], row: Row): Promise<void> {
  const columns = Object.keys(row);
  const values = columns.map((c) => {
    const v = row[c];
    return v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v;
  });
  const updates = columns.filter((c) => !keys.includes(c)).map((c) => `${c} = excluded.${c}`);
  await client.query(
    `insert into ${table} (${columns.join(", ")}) values (${columns.map((_, i) => `$${i + 1}`).join(", ")})
     on conflict (${keys.join(", ")}) do update set ${[...updates, "updated_at = now()"].join(", ")}`,
    values,
  );
}

/** Ghi cột mở rộng của một dòng đã có (`daily_metrics`, `sleeps`) theo ngày. */
async function updateColumns(client: pg.PoolClient, table: string, dateColumn: string, userId: string, date: string, row: Row): Promise<void> {
  const columns = Object.keys(row);
  const values = columns.map((c) => {
    const v = row[c];
    return v !== null && typeof v === "object" && !(v instanceof Date) ? JSON.stringify(v) : v;
  });
  await client.query(
    `update ${table} set ${columns.map((c, i) => `${c} = $${i + 4}`).join(", ")}, updated_at = now()
     where user_id = $1 and source = $2 and ${dateColumn} = $3`,
    [userId, SOURCE, date, ...values],
  );
}

async function writeExtended(client: pg.PoolClient, userId: string, ext: SeedExtended): Promise<void> {
  const owner = { user_id: userId, source: SOURCE };
  for (const [date, row] of ext.daily) await updateColumns(client, "daily_metrics", "metric_date", userId, date, row);
  for (const [date, row] of ext.sleeps) await updateColumns(client, "sleeps", "sleep_date", userId, date, row);
  const key = ["user_id", "source"];
  // Bản thô được khoá theo người dùng và ngày nên chạy lại không đổi `id`, khoá ngoại không bị vỡ.
  const rawIdOf = new Map<string, string>();
  for (const { date, sourceActivityId, ...row } of ext.rawPayloads) {
    const id = uuidFrom(`${userId}:${date}:activity-detail`);
    rawIdOf.set(sourceActivityId, id);
    await upsertRow(client, "raw_payloads", [...key, "endpoint", "window_start"], { ...owner, id, endpoint: "activity-detail", ...row });
  }
  for (const r of ext.daySeries) await upsertRow(client, "day_series", [...key, "metric_date", "kind"], { ...owner, ...r });
  for (const r of ext.activityDetails) {
    await upsertRow(client, "activity_details", [...key, "source_activity_id"], {
      ...owner,
      ...r,
      raw_payload_id: rawIdOf.get(r.source_activity_id as string) ?? null,
    });
  }
  for (const r of ext.fitness) await upsertRow(client, "fitness_metrics", [...key, "metric_date"], { ...owner, ...r });
  for (const r of ext.body) await upsertRow(client, "body_measurements", [...key, "measure_date"], { ...owner, ...r });
  for (const r of ext.cycle) await upsertRow(client, "cycle_days", [...key, "cycle_date"], { ...owner, ...r });
}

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
  const extended = generateExtendedSeed(data, args.seed);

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
      await writeExtended(client, userId, extended);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
    console.log(
      `Đã ghi ${data.metrics.length} daily_metrics, ${data.sleeps.length} sleeps, ${data.activities.length} activities, ` +
        `${data.hr.ts.length} hr_samples, ${extended.daySeries.length} day_series, ` +
        `${extended.activityDetails.length} activity_details, ${extended.fitness.length} fitness_metrics, ` +
        `${extended.body.length} body_measurements, ${extended.cycle.length} cycle_days (${data.from} → ${data.to}) vào ${database}.`,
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
