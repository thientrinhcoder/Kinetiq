// Lệnh `pnpm --filter @kinetiq/worker scores:calibration -- --user <id> [--from YYYY-MM-DD] [--to YYYY-MM-DD]
// [--energy <file.csv>]`: tính các chỉ tiêu hiệu chỉnh Spec §12.3 làm được từ bảng `scores` đã lưu
// (`algo_version` hiện hành) và đối chiếu với Body Battery, `sleeps.vendor_score` của nguồn.
//
// Đầu ra chỉ có số tổng hợp (số ngày, trung vị, tỷ lệ, hệ số Spearman, đạt hay lệch so với mục tiêu):
// không in mã người dùng, không in chuỗi số đo hay điểm theo ngày. Chỉ đọc, dưới RLS của chính người đó,
// nên chạy lại với cùng dữ liệu cho cùng đầu ra. Ngày có `value` hoặc `confidence` null được bỏ qua và
// đếm vào "không tính được". Mã thoát 1 khi lỗi, 2 khi sai tham số.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { createDatabase, dailyMetrics, scores, sleeps, withUserContext, type Database } from "@kinetiq/db";
import { ALGO_VERSION, recoveryBand } from "@kinetiq/scoring";
import { and, eq, gte, lte, type Column, type SQL } from "drizzle-orm";
import { requireDatabaseUrl } from "./cli-args.js";

const USAGE =
  "scores:calibration -- --user <id> [--from YYYY-MM-DD] [--to YYYY-MM-DD] [--energy <file.csv>] [--source garmin]";
const MASKED_USER_ID = "<đã che>";
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = ["recovery", "sleep", "strain"] as const;
type Kind = (typeof KINDS)[number];

/** Biên buổi chạy gần "45 phút" của chỉ tiêu Strain buổi chạy (Spec §12.3). */
const RUN_MINUTES = { min: 35, max: 55 } as const;
/** Số cặp tối thiểu để tính tương quan hạng. */
const MIN_PAIRS = 3;

export class UsageError extends Error {}

// ---------------------------------------------------------------- thống kê thuần

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Hạng 1..n, giá trị trùng nhau lấy hạng trung bình. */
function averageRanks(values: readonly number[]): number[] {
  const order = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length).fill(0);
  for (let start = 0; start < order.length; ) {
    let end = start;
    while (end + 1 < order.length && order[end + 1]!.v === order[start]!.v) end += 1;
    const rank = (start + end) / 2 + 1;
    for (let k = start; k <= end; k += 1) ranks[order[k]!.i] = rank;
    start = end + 1;
  }
  return ranks;
}

/** Hệ số tương quan hạng Spearman (Pearson trên hạng trung bình); null khi < 3 cặp hoặc một chuỗi không đổi. */
export function spearman(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length !== ys.length) throw new RangeError("spearman: hai chuỗi phải cùng độ dài");
  if (xs.length < MIN_PAIRS) return null;
  const rx = averageRanks(xs);
  const ry = averageRanks(ys);
  const mean = (a: readonly number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const mx = mean(rx);
  const my = mean(ry);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < rx.length; i += 1) {
    sxy += (rx[i]! - mx) * (ry[i]! - my);
    sxx += (rx[i]! - mx) ** 2;
    syy += (ry[i]! - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return sxy / Math.sqrt(sxx * syy);
}

export interface BandShares {
  n: number;
  green: number | null;
  yellow: number | null;
  red: number | null;
}

/** Tỷ lệ (0–100) ngày rơi vào mỗi dải Hồi phục, theo `recoveryBand` của tham số. */
export function bandShares(values: readonly number[]): BandShares {
  const n = values.length;
  if (n === 0) return { n, green: null, yellow: null, red: null };
  const count = { green: 0, yellow: 0, red: 0 };
  for (const v of values) count[recoveryBand(v)] += 1;
  return {
    n,
    green: (count.green / n) * 100,
    yellow: (count.yellow / n) * 100,
    red: (count.red / n) * 100,
  };
}

// ---------------------------------------------------------------- CSV cảm nhận năng lượng

export interface EnergyEntry {
  date: string;
  energy: number;
}

/**
 * `ngày,năng lượng 1–5`: dòng đầu là tiêu đề, dòng để trống năng lượng bị bỏ qua. Lỗi nêu số dòng
 * chứ không chép nội dung dòng.
 */
export function parseEnergyCsv(text: string): EnergyEntry[] {
  const out: EnergyEntry[] = [];
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  lines.forEach((line, index) => {
    if (index === 0 || line.trim() === "") return;
    const [rawDate = "", rawEnergy = ""] = line.split(",").map((c) => c.trim());
    if (rawEnergy === "") return;
    if (!isCalendarDate(rawDate)) throw new RangeError(`cam-nhan.csv dòng ${index + 1}: ngày phải có dạng YYYY-MM-DD.`);
    const energy = Number(rawEnergy.replace(",", "."));
    if (!Number.isFinite(energy) || energy < 1 || energy > 5) {
      throw new RangeError(`cam-nhan.csv dòng ${index + 1}: năng lượng phải là số từ 1 đến 5.`);
    }
    out.push({ date: rawDate, energy });
  });
  return out;
}

function isCalendarDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

// ---------------------------------------------------------------- tổng hợp chỉ tiêu

export interface CalibrationScoreRow {
  date: string;
  kind: Kind;
  value: number | null;
  confidence: string | null;
  components: unknown;
}

export interface CalibrationInput {
  scores: readonly CalibrationScoreRow[];
  /** Body Battery cao nhất của ngày (gần nhất với lúc thức dậy sáng). */
  bodyBatteryMax: ReadonlyArray<{ date: string; value: number | null }>;
  vendorSleepScore: ReadonlyArray<{ date: string; value: number | null }>;
  /** `null` khi không có file cảm nhận. */
  energy: readonly EnergyEntry[] | null;
}

export type Verdict = "đạt" | "lệch" | "chưa đủ dữ liệu" | "tham khảo";

export interface Metric {
  label: string;
  /** Giá trị đã định dạng; "không có" khi chưa tính được. */
  result: string;
  n: number;
  target: string;
  verdict: Verdict;
}

export interface KindCounts {
  scored: number;
  /** Dòng có `value` null: ngày không tính được. */
  notComputable: number;
  /** Ngày trong khoảng không có dòng nào của loại này. */
  missingRow: number;
}

export interface Calibration {
  range: { from: string; to: string } | null;
  daysInRange: number;
  fullyScoredDays: number;
  perKind: Record<Kind, KindCounts>;
  recoveryConfidence: Record<string, number>;
  strainNotComputableFlagged: number;
  metrics: Metric[];
}

const fmt = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");

function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let ms = Date.parse(`${from}T00:00:00Z`); ms <= Date.parse(`${to}T00:00:00Z`); ms += DAY_MS) {
    out.push(new Date(ms).toISOString().slice(0, 10));
  }
  return out;
}

interface StrainActivityView {
  type: string;
  durationMin: number;
  strain: number;
}

/** Đọc phòng thủ `components` của dòng strain đã lưu; hình dạng sai thì coi như không có buổi tập. */
function readStrainComponents(components: unknown): { activities: StrainActivityView[]; flags: string[] } {
  const record = (components ?? {}) as { activities?: unknown; flags?: unknown };
  const activities: StrainActivityView[] = [];
  if (Array.isArray(record.activities)) {
    for (const a of record.activities as Array<Record<string, unknown>>) {
      if (typeof a?.type === "string" && typeof a.durationMin === "number" && typeof a.strain === "number") {
        activities.push({ type: a.type, durationMin: a.durationMin, strain: a.strain });
      }
    }
  }
  const flags = Array.isArray(record.flags) ? record.flags.filter((f): f is string => typeof f === "string") : [];
  return { activities, flags };
}

function rangeMetric(label: string, values: readonly number[], target: { min: number; max: number }, unit = ""): Metric {
  const m = median(values);
  const targetText = `${target.min}–${target.max}${unit}`;
  if (m === null) return { label, result: "không có", n: 0, target: targetText, verdict: "chưa đủ dữ liệu" };
  return {
    label,
    result: `${fmt(m)}${unit}`,
    n: values.length,
    target: targetText,
    verdict: m >= target.min && m <= target.max ? "đạt" : "lệch",
  };
}

function shareMetric(label: string, share: number | null, n: number, target: { min: number; max: number }): Metric {
  const targetText = `${target.min}–${target.max}%`;
  if (share === null) return { label, result: "không có", n, target: targetText, verdict: "chưa đủ dữ liệu" };
  return {
    label,
    result: `${fmt(share)}%`,
    n,
    target: targetText,
    verdict: share >= target.min && share <= target.max ? "đạt" : "lệch",
  };
}

function correlationMetric(
  label: string,
  pairs: ReadonlyArray<readonly [number, number]>,
  minimum: number | null,
): Metric {
  const rho = spearman(
    pairs.map((p) => p[0]),
    pairs.map((p) => p[1]),
  );
  const target = minimum === null ? "không có trong 12.3" : `≥ ${fmt(minimum, 2)}`;
  if (rho === null) return { label, result: "không có", n: pairs.length, target, verdict: "chưa đủ dữ liệu" };
  return {
    label,
    result: fmt(rho, 2),
    n: pairs.length,
    target,
    verdict: minimum === null ? "tham khảo" : rho >= minimum ? "đạt" : "lệch",
  };
}

function pairByDate(
  left: ReadonlyMap<string, number>,
  right: ReadonlyArray<{ date: string; value: number | null }>,
): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (const r of right) {
    const l = left.get(r.date);
    if (l !== undefined && r.value !== null) pairs.push([l, r.value]);
  }
  return pairs;
}

export function buildCalibration(input: CalibrationInput): Calibration {
  const byKind: Record<Kind, Map<string, CalibrationScoreRow>> = {
    recovery: new Map(),
    sleep: new Map(),
    strain: new Map(),
  };
  for (const row of input.scores) byKind[row.kind].set(row.date, row);

  const allDates = [...new Set(input.scores.map((r) => r.date))].sort();
  const range = allDates.length > 0 ? { from: allDates[0]!, to: allDates.at(-1)! } : null;
  const days = range ? datesBetween(range.from, range.to) : [];

  const value = (kind: Kind, date: string): number | null => byKind[kind].get(date)?.value ?? null;
  const perKind = {} as Record<Kind, KindCounts>;
  for (const kind of KINDS) {
    const rows = [...byKind[kind].values()];
    perKind[kind] = {
      scored: rows.filter((r) => r.value !== null).length,
      notComputable: rows.filter((r) => r.value === null).length,
      missingRow: days.filter((d) => !byKind[kind].has(d)).length,
    };
  }
  const fullyScoredDays = days.filter((d) => KINDS.every((k) => value(k, d) !== null)).length;

  const recoveryConfidence: Record<string, number> = {};
  for (const r of byKind.recovery.values()) {
    if (r.value === null) continue;
    const key = r.confidence ?? "không rõ";
    recoveryConfidence[key] = (recoveryConfidence[key] ?? 0) + 1;
  }

  const recoveryValues = [...byKind.recovery.values()].flatMap((r) => (r.value === null ? [] : [r.value]));
  const sleepValues = [...byKind.sleep.values()].flatMap((r) => (r.value === null ? [] : [r.value]));
  const shares = bandShares(recoveryValues);

  const lowActivity: number[] = [];
  const runAll: number[] = [];
  const runAbout45: number[] = [];
  let strainNotComputableFlagged = 0;
  for (const row of byKind.strain.values()) {
    if (row.value === null) continue;
    const { activities, flags } = readStrainComponents(row.components);
    if (flags.includes("strain_not_computable")) {
      strainNotComputableFlagged += 1;
      continue;
    }
    if (activities.length === 0) lowActivity.push(row.value);
    for (const a of activities) {
      if (!/running/i.test(a.type)) continue;
      runAll.push(a.strain);
      if (a.durationMin >= RUN_MINUTES.min && a.durationMin <= RUN_MINUTES.max) runAbout45.push(a.strain);
    }
  }

  const recoveryByDate = new Map(mapValues(byKind.recovery));
  const sleepByDate = new Map(mapValues(byKind.sleep));

  const metrics: Metric[] = [
    shareMetric("Dải xanh Hồi phục", shares.green, shares.n, { min: 35, max: 55 }),
    shareMetric("Dải vàng Hồi phục", shares.yellow, shares.n, { min: 30, max: 50 }),
    shareMetric("Dải đỏ Hồi phục", shares.red, shares.n, { min: 10, max: 20 }),
    correlationMetric("Spearman Hồi phục ↔ Body Battery sáng (cao nhất ngày)", pairByDate(recoveryByDate, input.bodyBatteryMax), 0.5),
    rangeMetric("Giấc ngủ % trung vị", sleepValues, { min: 75, max: 90 }),
    rangeMetric("Strain ngày ít vận động (ngày không có buổi tập), trung vị", lowActivity, { min: 2, max: 6 }),
    rangeMetric("Strain buổi chạy 35–55 phút, trung vị", runAbout45, { min: 8, max: 12 }),
    { ...rangeMetric("Strain mọi buổi chạy, trung vị", runAll, { min: 8, max: 12 }), verdict: runAll.length === 0 ? "chưa đủ dữ liệu" : "tham khảo" },
    correlationMetric("Spearman Giấc ngủ ↔ vendor_score của Garmin", pairByDate(sleepByDate, input.vendorSleepScore), null),
  ];
  if (input.energy !== null) {
    metrics.push(
      correlationMetric(
        "Spearman Hồi phục ↔ năng lượng tự đánh giá 1–5",
        pairByDate(
          recoveryByDate,
          input.energy.map((e) => ({ date: e.date, value: e.energy })),
        ),
        0.3,
      ),
    );
  }

  return {
    range,
    daysInRange: days.length,
    fullyScoredDays,
    perKind,
    recoveryConfidence,
    strainNotComputableFlagged,
    metrics,
  };
}

function mapValues(rows: ReadonlyMap<string, CalibrationScoreRow>): Array<[string, number]> {
  return [...rows.values()].flatMap((r): Array<[string, number]> => (r.value === null ? [] : [[r.date, r.value]]));
}

// ---------------------------------------------------------------- định dạng đầu ra

const KIND_LABEL: Record<Kind, string> = { recovery: "Hồi phục", sleep: "Giấc ngủ", strain: "Strain" };

/** Văn bản tổng hợp, không chứa mã người dùng thật hay số liệu theo ngày; ổn định giữa các lần chạy. */
export function formatCalibration(c: Calibration, options: { energyFile: boolean }): string {
  const lines: string[] = [];
  lines.push(`Người dùng: ${MASKED_USER_ID}; algo_version ${ALGO_VERSION}`);
  lines.push(
    c.range
      ? `Khoảng ngày có điểm: ${c.range.from} … ${c.range.to} (${c.daysInRange} ngày); đủ cả ba loại: ${c.fullyScoredDays} ngày`
      : "Chưa có dòng điểm nào trong khoảng đã chọn",
  );
  for (const kind of KINDS) {
    const k = c.perKind[kind];
    lines.push(`${KIND_LABEL[kind]}: có điểm ${k.scored}, không tính được ${k.notComputable}, không có dòng ${k.missingRow}`);
  }
  const confidence = Object.entries(c.recoveryConfidence)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, n]) => `${name} ${n}`)
    .join(", ");
  lines.push(`Độ tin cậy Hồi phục: ${confidence || "không có"}`);
  lines.push(`Strain gắn cờ strain_not_computable (loại khỏi chỉ tiêu Strain): ${c.strainNotComputableFlagged}`);
  lines.push(options.energyFile ? "Cảm nhận năng lượng: có file CSV" : "Cảm nhận năng lượng: chưa có số liệu");
  lines.push("");
  lines.push("Chỉ tiêu | Kết quả | n | Mục tiêu | Đánh giá");
  for (const m of c.metrics) lines.push(`${m.label} | ${m.result} | ${m.n} | ${m.target} | ${m.verdict}`);
  return `${lines.join("\n")}\n`;
}

// ---------------------------------------------------------------- tham số và đọc database

export interface CalibrationArgs {
  userId: string;
  source: "garmin";
  from?: string;
  to?: string;
  energyPath?: string;
}

export function parseCalibrationArgs(argv: readonly string[]): CalibrationArgs {
  const args = argv.filter((a, i) => !(a === "--" && i === argv.indexOf("--")));
  let values;
  try {
    ({ values } = parseArgs({
      args,
      options: {
        user: { type: "string" },
        from: { type: "string" },
        to: { type: "string" },
        energy: { type: "string" },
        source: { type: "string", default: "garmin" },
      },
      strict: true,
    }));
  } catch (err) {
    throw new UsageError(`${err instanceof Error ? err.message : String(err)}. Cách dùng: ${USAGE}`);
  }
  if (!values.user) throw new UsageError(`Thiếu --user. Cách dùng: ${USAGE}`);
  if (values.source !== "garmin") throw new UsageError(`Nguồn "${values.source}" chưa được hỗ trợ (chỉ: garmin).`);
  for (const [name, date] of [["--from", values.from], ["--to", values.to]] as const) {
    if (date !== undefined && !isCalendarDate(date)) throw new UsageError(`${name} phải có dạng YYYY-MM-DD. Cách dùng: ${USAGE}`);
  }
  return {
    userId: values.user,
    source: "garmin",
    ...(values.from ? { from: values.from } : {}),
    ...(values.to ? { to: values.to } : {}),
    ...(values.energy ? { energyPath: values.energy } : {}),
  };
}

async function readCalibrationInput(
  db: Database,
  args: CalibrationArgs,
  energy: readonly EnergyEntry[] | null,
): Promise<CalibrationInput> {
  const { userId, source } = args;
  const inRange = (column: Column): SQL[] => [
    ...(args.from ? [gte(column, args.from)] : []),
    ...(args.to ? [lte(column, args.to)] : []),
  ];
  return withUserContext(db, { userId, role: "member" }, async (tx) => {
    const scoreRows = await tx
      .select({
        date: scores.scoreDate,
        kind: scores.kind,
        value: scores.value,
        confidence: scores.confidence,
        components: scores.components,
      })
      .from(scores)
      .where(and(eq(scores.userId, userId), eq(scores.algoVersion, ALGO_VERSION), ...inRange(scores.scoreDate)));
    const battery = await tx
      .select({ date: dailyMetrics.metricDate, value: dailyMetrics.bodyBatteryMax })
      .from(dailyMetrics)
      .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.source, source), ...inRange(dailyMetrics.metricDate)));
    const vendor = await tx
      .select({ date: sleeps.sleepDate, value: sleeps.vendorScore })
      .from(sleeps)
      .where(and(eq(sleeps.userId, userId), eq(sleeps.source, source), ...inRange(sleeps.sleepDate)));
    return {
      scores: scoreRows.flatMap((r): CalibrationScoreRow[] =>
        (KINDS as readonly string[]).includes(r.kind)
          ? [{ date: r.date, kind: r.kind as Kind, value: r.value, confidence: r.confidence, components: r.components }]
          : [],
      ),
      bodyBatteryMax: battery,
      vendorSleepScore: vendor,
      energy,
    };
  });
}

/** File cảm nhận không bắt buộc: không có file hoặc chưa điền dòng nào thì bỏ chỉ tiêu này. */
function loadEnergy(path: string | undefined): EnergyEntry[] | null {
  if (!path) return null;
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
  const entries = parseEnergyCsv(text);
  return entries.length >= MIN_PAIRS ? entries : null;
}

async function main(): Promise<number> {
  let args: CalibrationArgs;
  try {
    args = parseCalibrationArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof UsageError) {
      console.error(err.message);
      return 2;
    }
    throw err;
  }
  const energy = loadEnergy(args.energyPath);
  const { db, pool } = createDatabase(requireDatabaseUrl());
  try {
    const input = await readCalibrationInput(db, args, energy);
    process.stdout.write(formatCalibration(buildCalibration(input), { energyFile: energy !== null }));
    return 0;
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
