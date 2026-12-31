import {
  METRIC_CATALOG,
  TrendResponseSchema,
  type CyclePhase,
  type MetricBaseline,
  type MetricCode,
  type TrendRange,
  type TrendResponse,
  TREND_BASELINE_KEYS,
  defaultTrendBucket,
  trendHasBaseline,
  trendIsAdditive,
  trendPeriodStart,
  type TrendBucket,
  type TrendPoint,
} from "@kinetiq/contracts";
import { bodyMeasurements, cycleDays, dailyMetrics, fitnessMetrics, mergeBodyByDate, readBodyRows, sleeps, type BodyMeasurementColumn, type UserTransaction } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { and, asc, between, eq, isNotNull, min, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { shiftDate } from "../today/today-date.js";
import {
  BODY_COLUMNS,
  DAILY_COLUMNS,
  FITNESS_COLUMNS,
  SLEEP_COLUMNS,
  columnOf,
  convertColumnValue,
  nightBeforeClock,
  readEverSeen,
  roundForCode,
  type ColumnMetric,
} from "./metric-columns.js";
import { readBandsAt } from "./recovery-baselines.js";
import { readStressBaselineAt } from "./stress-baseline.js";
import { CHRONIC_LOAD_DAYS } from "./screen-context.js";

/*
 * Xu hướng của một mã (`GET /api/metrics/trend`): một truy vấn tổng hợp theo ngày (`generate_series` nối trái bảng
 * nguồn), ngày thiếu là `null`. Khoảng dài hoặc khi hỏi `bucket` thì gộp chính các ngày đó theo tuần, tháng, năm bằng
 * `date_trunc`, tính lúc đọc (không có bảng tổng hợp). Nền cá nhân cho HRV, nhịp nghỉ, nhịp thở
 * khi ngủ; lớp giai đoạn chu kỳ khi có `cycle_days`.
 */

type ColumnSource = {
  kind: "column";
  table: PgTable;
  dateColumn: string;
  spec: ColumnMetric<Record<string, unknown>>;
};
type ScoreSource = { kind: "score"; scoreKind: "recovery" | "sleep" | "strain"; expr: (t: SQL) => SQL; chronic?: boolean };
type ClockSource = { kind: "sleepClock"; column: "sleep_start" | "sleep_end" };
/** Căng thẳng, Năng lượng tự tính ở `derived_days`: chỉ đọc một trường số của `summary` (không đọc chuỗi trong ngày). */
type DerivedSource = { kind: "derived"; derivedKind: "stress" | "energy"; field: string };
/** Tổng ngủ trưa: `sleeps.nap_seconds` của ngày có giấc ngủ chính, không thì `daily_metrics.nap_seconds`. */
type NapSource = { kind: "nap"; spec: ColumnMetric<Record<string, unknown>> };
/**
 * Số đo cơ thể: Garmin và lần khám tự nhập có thể cùng một ngày, nên mỗi ngày gộp hai nguồn theo từng chỉ số
 * (lần khám thắng, `mergeBodyByDate`) thay vì lấy trung bình.
 */
type BodySource = { kind: "body"; spec: ColumnMetric<Record<string, unknown>> };
export type TrendSource = ColumnSource | ScoreSource | ClockSource | DerivedSource | NapSource | BodySource;

function columnSources(table: PgTable, dateColumn: string, specs: ReadonlyArray<ColumnMetric<never>>): Array<[MetricCode, TrendSource]> {
  return specs
    .filter((spec) => !spec.text && METRIC_CATALOG[spec.code].trend)
    .map((spec) => [spec.code, { kind: "column", table, dateColumn, spec: spec as ColumnMetric<Record<string, unknown>> }]);
}

/** Giá trị số của điểm (chỉ khi điểm tính được) hoặc một đường dẫn trong `components`. */
const scoreValue = (t: SQL) => sql`${t}.value::float8`;
const scorePath = (path: string) => (t: SQL) => sql`case when ${t}.value is not null then (${t}.components #>> ${`{${path}}`}::text[])::float8 end`;
const loadPath = (path: string) => (t: SQL) => sql`(${t}.components #>> ${`{load,${path}}`}::text[])::float8`;

const SOURCES = new Map<MetricCode, TrendSource>([
  ...columnSources(dailyMetrics, "metricDate", DAILY_COLUMNS as ReadonlyArray<ColumnMetric<never>>),
  ...columnSources(sleeps, "sleepDate", SLEEP_COLUMNS as ReadonlyArray<ColumnMetric<never>>),
  ...columnSources(fitnessMetrics, "metricDate", FITNESS_COLUMNS as ReadonlyArray<ColumnMetric<never>>),
  ...BODY_COLUMNS.filter((spec) => METRIC_CATALOG[spec.code].trend).map(
    (spec): [MetricCode, TrendSource] => [spec.code, { kind: "body", spec: spec as ColumnMetric<Record<string, unknown>> }],
  ),
  ["nap.total", { kind: "nap", spec: DAILY_COLUMNS.find((c) => c.code === "nap.total") as ColumnMetric<Record<string, unknown>> }],
  ["sleep.start", { kind: "sleepClock", column: "sleep_start" }],
  ["sleep.end", { kind: "sleepClock", column: "sleep_end" }],
  ["sleep.score", { kind: "score", scoreKind: "sleep", expr: scoreValue }],
  ["sleep.need", { kind: "score", scoreKind: "sleep", expr: scorePath("need,totalMin") }],
  ["sleep.debt", { kind: "score", scoreKind: "sleep", expr: scorePath("secondary,debtMin") }],
  ["sleep.efficiency", { kind: "score", scoreKind: "sleep", expr: scorePath("secondary,efficiencyPct") }],
  ["sleep.consistency", { kind: "score", scoreKind: "sleep", expr: scorePath("secondary,consistency") }],
  ["sleep.restorative_pct", { kind: "score", scoreKind: "sleep", expr: scorePath("secondary,restorativePct") }],
  ["recovery.score", { kind: "score", scoreKind: "recovery", expr: scoreValue }],
  ["strain.day", { kind: "score", scoreKind: "strain", expr: scoreValue }],
  ["load.acute", { kind: "score", scoreKind: "strain", expr: loadPath("acute") }],
  ["load.chronic", { kind: "score", scoreKind: "strain", expr: loadPath("chronic"), chronic: true }],
  ["load.acwr", { kind: "score", scoreKind: "strain", expr: loadPath("acwr"), chronic: true }],
  ["stress.self_avg", { kind: "derived", derivedKind: "stress", field: "avg" }],
  ["stress.self_sleep_avg", { kind: "derived", derivedKind: "stress", field: "sleepAvg" }],
  ["energy.self_wake", { kind: "derived", derivedKind: "energy", field: "atWake" }],
  ["energy.self_bed", { kind: "derived", derivedKind: "energy", field: "atBed" }],
]);

/** Nguồn xu hướng của mã; mọi mã `trend: true` của danh mục phải có nguồn (kiểm khi khởi động). */
export function trendSource(code: MetricCode): TrendSource | undefined {
  return SOURCES.get(code);
}

/** Mã có xu hướng mà chưa có nguồn: rỗng khi đủ. */
export function trendCodesWithoutSource(): MetricCode[] {
  return (Object.keys(METRIC_CATALOG) as MetricCode[]).filter((code) => METRIC_CATALOG[code].trend && !SOURCES.has(code));
}

interface DayRow {
  date: string;
  value: number | null;
}

interface PeriodRow extends DayRow {
  min: number | null;
  max: number | null;
  sum: number | null;
  days: number;
}

/** Gộp các ngày theo kỳ cho nguồn đã đọc ra ngày (số đo cơ thể gộp hai nguồn trong mã, không gộp trong SQL). */
export function groupDays(rows: readonly DayRow[], bucket: TrendBucket): PeriodRow[] {
  const out: PeriodRow[] = [];
  for (const { date, value } of rows) {
    const start = trendPeriodStart(date, bucket);
    let period = out.at(-1);
    if (period?.date !== start) {
      period = { date: start, value: null, min: null, max: null, sum: null, days: 0 };
      out.push(period);
    }
    if (value === null) continue;
    period.days += 1;
    period.sum = (period.sum ?? 0) + value;
    period.min = Math.min(period.min ?? value, value);
    period.max = Math.max(period.max ?? value, value);
    period.value = period.sum / period.days;
  }
  return out;
}

/** Các ngày của `daily` gộp theo kỳ; `date_trunc('week')` của Postgres bắt đầu Thứ Hai, ngày đã là ngày Việt Nam. */
const periodQuery = (daily: SQL, bucket: TrendBucket): SQL => sql`
  select to_char(date_trunc(${bucket}, t.date::timestamp), 'YYYY-MM-DD') as date, avg(t.value)::float8 as value,
    min(t.value)::float8 as min, max(t.value)::float8 as max, sum(t.value)::float8 as sum, count(t.value)::int as days
  from (${daily}) t group by 1 order by 1`;

/** Mỗi ngày của khoảng một giá trị của chỉ số cơ thể sau khi gộp hai nguồn; ngày không đo là `null`. */
async function bodyTrendRows(tx: UserTransaction, userId: string, column: string, from: string, end: string): Promise<DayRow[]> {
  const merged = new Map(mergeBodyByDate(await readBodyRows(tx, userId, from, end)).map((d) => [d.date, d.merged]));
  const rows: DayRow[] = [];
  for (let date = from; date <= end; date = shiftDate(date, 1)) {
    rows.push({ date, value: merged.get(date)?.[column as BodyMeasurementColumn]?.value ?? null });
  }
  return rows;
}

/** Một truy vấn tổng hợp theo ngày cho nguồn từ database; `chronicFrom` là ngày đầu hiện tải 28 ngày. */
function trendQuery(source: Exclude<TrendSource, BodySource>, userId: string, from: string, end: string, chronicFrom: string | null): SQL {
  const days = sql`generate_series(${from}::date::timestamp, ${end}::date::timestamp, interval '1 day') as g(d)`;
  if (source.kind === "column") {
    const column = columnOf(source.table, source.spec.column);
    // Mốc giờ đêm trước phải về cùng trục trước khi lấy trung bình; đổi lại lần nữa sau khi đọc không làm số đổi.
    const value = source.spec.map === nightBeforeClock ? sql`case when ${column} > 720 then ${column} - 1440 else ${column} end` : column;
    const date = columnOf(source.table, source.dateColumn);
    const user = columnOf(source.table, "userId");
    return sql`select to_char(g.d, 'YYYY-MM-DD') as date, avg(${value})::float8 as value
      from ${days} left join ${source.table} on ${user} = ${userId} and ${date} = g.d::date
      group by g.d order by g.d`;
  }
  if (source.kind === "nap") {
    return sql`select to_char(g.d, 'YYYY-MM-DD') as date, avg(coalesce(s.nap_seconds, d.nap_seconds))::float8 as value
      from ${days} left join sleeps s on s.user_id = ${userId} and s.sleep_date = g.d::date
      left join daily_metrics d on d.user_id = ${userId} and d.metric_date = g.d::date
      group by g.d order by g.d`;
  }
  if (source.kind === "sleepClock") {
    return sql`select to_char(g.d, 'YYYY-MM-DD') as date,
        avg(extract(epoch from (s.${sql.raw(source.column)} - (g.d at time zone 'Asia/Ho_Chi_Minh'))) / 60)::float8 as value
      from ${days} left join sleeps s on s.user_id = ${userId} and s.sleep_date = g.d::date
      group by g.d order by g.d`;
  }
  if (source.kind === "derived") {
    // Mỗi (ngày, loại) đọc phiên bản công thức hiện hành nếu có, không thì phiên bản mới nhất (như `readDerivedDays`).
    const derived = sql`(select distinct on (metric_date) metric_date, summary from derived_days
        where user_id = ${userId} and kind = ${source.derivedKind} and metric_date between ${from}::date and ${end}::date
        order by metric_date, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc) t`;
    return sql`select to_char(g.d, 'YYYY-MM-DD') as date,
        avg(case when jsonb_typeof(t.summary -> ${source.field}) = 'number' then (t.summary ->> ${source.field})::float8 end)::float8 as value
      from ${days} left join ${derived} on t.metric_date = g.d::date
      group by g.d order by g.d`;
  }
  // Điểm: mỗi ngày đọc phiên bản công thức hiện hành nếu có, không thì phiên bản mới nhất (như GET /api/scores).
  const picked = sql`(select distinct on (score_date) score_date, value, components from scores
      where user_id = ${userId} and kind = ${source.scoreKind} and score_date between ${from}::date and ${end}::date
      order by score_date, (algo_version = ${ALGO_VERSION}) desc, string_to_array(algo_version, '.')::int[] desc) t`;
  const expr = source.expr(sql`t`);
  const gated = source.chronic
    ? chronicFrom === null
      ? sql`null::float8`
      : sql`case when g.d >= ${chronicFrom}::date then ${expr} end`
    : expr;
  return sql`select to_char(g.d, 'YYYY-MM-DD') as date, avg(${gated})::float8 as value
    from ${days} left join ${picked} on t.score_date = g.d::date
    group by g.d order by g.d`;
}

/** Gộp các ngày liền nhau cùng giai đoạn chu kỳ thành khoảng. */
export function cycleRanges(rows: ReadonlyArray<{ date: string; phase: CyclePhase }>): Array<{ start: string; end: string; phase: CyclePhase }> {
  const out: Array<{ start: string; end: string; phase: CyclePhase }> = [];
  for (const row of rows) {
    const last = out[out.length - 1];
    if (last && last.phase === row.phase && shiftDate(last.end, 1) === row.date) last.end = row.date;
    else out.push({ start: row.date, end: row.date, phase: row.phase });
  }
  return out;
}

const CYCLE_PHASES: ReadonlySet<string> = new Set(["menstrual", "follicular", "ovulation", "luteal"]);

async function readCycle(tx: UserTransaction, userId: string, from: string, end: string) {
  const rows = await tx
    .select({ date: cycleDays.cycleDate, phase: cycleDays.phase })
    .from(cycleDays)
    .where(and(eq(cycleDays.userId, userId), between(cycleDays.cycleDate, from, end), isNotNull(cycleDays.phase)))
    .orderBy(asc(cycleDays.cycleDate));
  return cycleRanges(rows.filter((r): r is { date: string; phase: CyclePhase } => r.phase !== null && CYCLE_PHASES.has(r.phase)));
}

/** Mã Garmin chưa từng có giá trị (người dùng đã có dữ liệu): xu hướng `unsupported`. */
async function neverSeen(tx: UserTransaction, userId: string, code: MetricCode, source: TrendSource): Promise<boolean> {
  if (METRIC_CATALOG[code].source !== "G") return false;
  if (source.kind === "column") return !(await readEverSeen(tx, source.table, userId, [source.spec])).has(code);
  if (source.kind === "body") return !(await readEverSeen(tx, bodyMeasurements, userId, [source.spec])).has(code);
  if (source.kind === "nap") {
    const [inSleeps, inDaily] = await Promise.all([
      readEverSeen(tx, sleeps, userId, SLEEP_COLUMNS.filter((c) => c.code === code)),
      readEverSeen(tx, dailyMetrics, userId, [source.spec]),
    ]);
    return !inSleeps.has(code) && !inDaily.has(code);
  }
  if (source.kind === "sleepClock") {
    const [row] = await tx.select({ id: sleeps.id }).from(sleeps).where(eq(sleeps.userId, userId)).limit(1);
    return row === undefined;
  }
  return false;
}

/** Khoảng `all` dài nhất, để một lần khám ghi từ nhiều chục năm trước không kéo dài biểu đồ. */
const MAX_ALL_DAYS = 20 * 366;

/** Ngày đầu của khoảng; `all` bắt đầu ở ngày đầu có dữ liệu của người đó, null khi chưa có. */
async function rangeStart(tx: UserTransaction, input: TrendInput, source: TrendSource): Promise<string | null> {
  if (input.range !== "all") return shiftDate(input.end, -(input.range - 1));
  let first = input.firstDataDate;
  if (source.kind === "body") {
    const [row] = await tx
      .select({ first: min(bodyMeasurements.measureDate) })
      .from(bodyMeasurements)
      .where(eq(bodyMeasurements.userId, input.userId));
    if (row?.first && (first === null || row.first < first)) first = row.first;
  }
  if (first === null || first > input.end) return null;
  const oldest = shiftDate(input.end, -(MAX_ALL_DAYS - 1));
  return first > oldest ? first : oldest;
}

export interface TrendInput {
  userId: string;
  metric: MetricCode;
  range: TrendRange;
  /** Bỏ trống: khoảng ngắn trả dạng cũ theo ngày, khoảng dài tự chọn kỳ. */
  bucket?: TrendBucket;
  end: string;
  firstDataDate: string | null;
}

const daysInclusive = (from: string, end: string): number => (Date.parse(end) - Date.parse(from)) / 86_400_000 + 1;

export async function buildTrend(tx: UserTransaction, input: TrendInput): Promise<TrendResponse> {
  const { userId, metric, range, end } = input;
  const source = trendSource(metric);
  if (!source) throw new Error(`build-trend: mã ${metric} có xu hướng mà chưa có nguồn`);
  const start = await rangeStart(tx, input, source);
  const from = start ?? end;
  const long = range === "all" || range === 365;
  const bucket = input.bucket ?? (long ? defaultTrendBucket(daysInclusive(from, end)) : null);

  const chronicFrom = input.firstDataDate === null ? null : shiftDate(input.firstDataDate, CHRONIC_LOAD_DAYS - 1);
  const convert = (value: number | string | null): number | null => {
    const n = value === null ? null : Number(value);
    if (n === null || !Number.isFinite(n)) return null;
    return source.kind === "column" || source.kind === "nap" || source.kind === "body"
      ? convertColumnValue(source.spec, n)
      : roundForCode(metric, n);
  };
  let points: TrendPoint[];
  if (bucket === null) {
    const rows =
      source.kind === "body"
        ? await bodyTrendRows(tx, userId, source.spec.column, from, end)
        : (await tx.execute<{ date: string; value: number | string | null }>(trendQuery(source, userId, from, end, chronicFrom))).rows;
    points = rows.map((r) => ({ date: r.date, value: convert(r.value) }));
  } else if (start === null) {
    points = [];
  } else {
    const rows =
      source.kind === "body"
        ? groupDays(await bodyTrendRows(tx, userId, source.spec.column, from, end), bucket)
        : (await tx.execute<PeriodRow & Record<string, unknown>>(periodQuery(trendQuery(source, userId, from, end, chronicFrom), bucket))).rows;
    points = rows.map((r) => {
      const value = convert(r.value);
      return {
        date: r.date,
        value,
        avg: value,
        min: convert(r.min),
        max: convert(r.max),
        ...(trendIsAdditive(metric) ? { sum: convert(r.sum) } : {}),
        daysWithData: r.days,
      };
    });
  }
  const hasValue = points.some((p) => p.value !== null);
  const hasAnyData = input.firstDataDate !== null;
  const status = hasValue ? "ok" : hasAnyData && (await neverSeen(tx, userId, metric, source)) ? "unsupported" : "no_data";

  let baseline: MetricBaseline | null = null;
  const daily = bucket === null || bucket === "day";
  if (daily && status === "ok" && trendHasBaseline(metric)) {
    const key = TREND_BASELINE_KEYS[metric];
    baseline = key === "stress" ? await readStressBaselineAt(tx, userId, end) : (await readBandsAt(tx, userId, end))[key];
  }
  const cycle = daily ? await readCycle(tx, userId, from, end) : [];

  return TrendResponseSchema.parse({
    metric,
    range,
    end,
    ...(bucket === null ? {} : { bucket, from }),
    status,
    points,
    baseline,
    ...(cycle.length > 0 ? { cycle } : {}),
  });
}
