import { METRIC_CATALOG, type MetricCode, type MetricInput } from "@kinetiq/contracts";
import type { BodyMeasurementColumn, cycleDays, dailyMetrics, fitnessMetrics, sleeps, sourceHrProfiles, UserTransaction } from "@kinetiq/db";
import { eq, getTableColumns, sql, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";

/*
 * Ánh xạ mã danh mục → cột của bảng chuẩn hoá, dùng chung cho phản hồi màn (giá trị một ngày), xu hướng
 * (giá trị theo ngày) và luật "chưa từng có giá trị" (`unsupported`). Mọi truy vấn chạy trên `tx` của
 * `UserContextService.run` và lọc theo mã người dùng.
 */

const MINUTES_PER_DAY = 1440;
const HALF_DAY = 720;

/** Mốc giờ của đêm trước ngày D: Garmin có khi trả 1360 (22:40 tối D−1) thay vì −80. */
export const nightBeforeClock = (minute: number): number => (minute > HALF_DAY ? minute - MINUTES_PER_DAY : minute);
/** Mốc giờ của đêm ngày D (đi ngủ tối D): sau nửa đêm (00:30) thành 1470. */
export const nightOfClock = (minute: number): number => (minute < HALF_DAY ? minute + MINUTES_PER_DAY : minute);

export interface ColumnMetric<R> {
  code: MetricCode;
  column: keyof R & string;
  /** Nhãn chữ thô (định dạng `label`). */
  text?: boolean;
  /** Giây → phút (thời lượng của danh mục tính phút). */
  secToMin?: boolean;
  /** Đổi giá trị sau khi đọc (mốc giờ đêm trước, đêm nay). */
  map?: (value: number) => number;
}

export interface RangeMetric<R> {
  code: MetricCode;
  low: keyof R & string;
  high: keyof R & string;
  map?: (value: number) => number;
}

type DailyRow = typeof dailyMetrics.$inferSelect;
type SleepRow = typeof sleeps.$inferSelect;
type FitnessRow = typeof fitnessMetrics.$inferSelect;
/** Số đo cơ thể đã gộp hai nguồn (`mergeLatestBody`), một số cho mỗi cột. */
export type BodyRow = Record<BodyMeasurementColumn, number | null>;
type HrProfileRow = typeof sourceHrProfiles.$inferSelect;
type CycleRow = typeof cycleDays.$inferSelect;

export const DAILY_COLUMNS: ReadonlyArray<ColumnMetric<DailyRow>> = [
  // Giấc ngủ (số Garmin của ngày thức dậy D)
  { code: "sleep_need.vendor_baseline", column: "sleepNeedBaselineMin" },
  { code: "sleep_need.vendor_actual", column: "sleepNeedActualMin" },
  { code: "sleep_need.vendor_next", column: "sleepNeedNextMin" },
  { code: "circadian.last_midpoint", column: "circadianLastMidpointMin", map: nightBeforeClock },
  { code: "circadian.alignment_status", column: "circadianStatus", text: true },
  { code: "nap.total", column: "napSeconds", secToMin: true },
  // Hồi phục
  { code: "hrv.night_avg", column: "hrvNightAvgMs" },
  { code: "hrv.night_5min_high", column: "hrvNight5minHighMs" },
  { code: "hrv.vendor_weekly_avg", column: "hrvWeeklyAvgMs" },
  { code: "hrv.vendor_status", column: "hrvStatus", text: true },
  { code: "hr.resting", column: "restingHrBpm" },
  { code: "hr.resting_7d", column: "restingHr7dBpm" },
  { code: "spo2.day_avg", column: "spo2AvgPct" },
  { code: "spo2.day_min", column: "spo2MinPct" },
  { code: "spo2.latest", column: "spo2LatestPct" },
  { code: "spo2.sleep_avg", column: "spo2SleepAvgPct" },
  { code: "spo2.avg_7d", column: "spo2Avg7dPct" },
  { code: "resp.day_avg", column: "respAvgBrpm" },
  { code: "resp.day_min", column: "respMinBrpm" },
  { code: "resp.day_max", column: "respMaxBrpm" },
  // Strain
  { code: "hr.min", column: "minHrBpm" },
  { code: "hr.max", column: "maxHrBpm" },
  { code: "activity_day.intensity_min.moderate", column: "intensityMinutesModerate" },
  { code: "activity_day.intensity_min.vigorous", column: "intensityMinutesVigorous" },
  { code: "activity_day.intensity_min.goal", column: "intensityMinutesGoal" },
  // Stress (thời lượng Căng thẳng giữ giây theo danh mục)
  { code: "stress.avg", column: "stressAvg" },
  { code: "stress.max", column: "stressMax" },
  { code: "stress.duration.rest", column: "stressRestSeconds" },
  { code: "stress.duration.low", column: "stressLowSeconds" },
  { code: "stress.duration.medium", column: "stressMediumSeconds" },
  { code: "stress.duration.high", column: "stressHighSeconds" },
  { code: "stress.duration.activity", column: "stressActivitySeconds" },
  { code: "stress.duration.uncategorized", column: "stressUncategorizedSeconds" },
  { code: "stress.qualifier", column: "stressQualifier", text: true },
  { code: "energy.vendor_max", column: "bodyBatteryMax" },
  { code: "energy.vendor_min", column: "bodyBatteryMin" },
  { code: "energy.vendor_latest", column: "bodyBatteryLatest" },
  { code: "energy.vendor_charged", column: "bodyBatteryCharged" },
  { code: "energy.vendor_drained", column: "bodyBatteryDrained" },
  // Sinh hoạt
  { code: "activity_day.steps", column: "steps" },
  { code: "activity_day.steps_goal", column: "stepsGoal" },
  { code: "activity_day.distance", column: "distanceM" },
  { code: "activity_day.floors_up", column: "floorsUp" },
  { code: "activity_day.floors_down", column: "floorsDown" },
  { code: "activity_day.kcal_active", column: "kcalActive" },
  { code: "activity_day.kcal_resting", column: "kcalResting" },
  { code: "activity_day.kcal_total", column: "kcalTotal" },
  { code: "nutrition.water_ml", column: "waterMl" },
  { code: "nutrition.water_goal_ml", column: "waterGoalMl" },
];

export const DAILY_RANGES: ReadonlyArray<RangeMetric<DailyRow>> = [
  { code: "sleep.vendor_bedtime_window", low: "bedtimeWindowStartMin", high: "bedtimeWindowEndMin", map: nightOfClock },
  { code: "circadian.optimal_window", low: "circadianWindowStartMin", high: "circadianWindowEndMin", map: nightBeforeClock },
  { code: "hrv.vendor_baseline", low: "hrvBaselineBalancedLowMs", high: "hrvBaselineBalancedUpperMs" },
];

export const SLEEP_COLUMNS: ReadonlyArray<ColumnMetric<SleepRow>> = [
  { code: "sleep.asleep", column: "asleepSeconds", secToMin: true },
  { code: "sleep.stage.deep", column: "deepSeconds", secToMin: true },
  { code: "sleep.stage.light", column: "lightSeconds", secToMin: true },
  { code: "sleep.stage.rem", column: "remSeconds", secToMin: true },
  { code: "sleep.stage.awake", column: "awakeSeconds", secToMin: true },
  { code: "sleep.unmeasurable", column: "unmeasurableSeconds", secToMin: true },
  { code: "sleep.awake_count", column: "awakeCount" },
  { code: "sleep.hr_avg", column: "avgHrBpm" },
  { code: "sleep.resp_avg", column: "avgRespirationBrpm" },
  { code: "sleep.resp_min", column: "minRespirationBrpm" },
  { code: "sleep.resp_max", column: "maxRespirationBrpm" },
  { code: "sleep.spo2_avg", column: "avgSpo2Pct" },
  { code: "sleep.spo2_min", column: "minSpo2Pct" },
  { code: "sleep.spo2_max", column: "maxSpo2Pct" },
  { code: "sleep.spo2_hr_avg", column: "spo2AvgHrBpm" },
  { code: "sleep.stress_avg", column: "avgStress" },
  { code: "sleep.vendor_score", column: "vendorScore" },
  { code: "sleep.stage_pct.deep", column: "deepPct" },
  { code: "sleep.stage_pct.light", column: "lightPct" },
  { code: "sleep.stage_pct.rem", column: "remPct" },
  // Ngủ trưa của ngày có giấc ngủ chính nằm ở đây; ngày không có giấc ngủ chính thì ở `daily_metrics`.
  { code: "nap.total", column: "napSeconds", secToMin: true },
];

const NAP_TOTAL = { code: "nap.total", secToMin: true } as const satisfies Pick<ColumnMetric<unknown>, "code" | "secToMin">;

/** Tổng ngủ trưa (phút) của ngày: `sleeps.nap_seconds` nếu có giấc ngủ chính, không thì `daily_metrics.nap_seconds`. */
export function napTotalMinutes(night: { napSeconds: number | null } | null | undefined, day: { napSeconds: number | null } | null | undefined): number | null {
  return convertColumnValue(NAP_TOTAL, night?.napSeconds ?? day?.napSeconds ?? null);
}

/** Đo không theo ngày: màn lấy lần đo gần nhất không sau ngày đang xem. */
export const FITNESS_COLUMNS: ReadonlyArray<ColumnMetric<FitnessRow>> = [
  { code: "fitness.vo2max", column: "vo2max" },
  { code: "fitness.vendor_age", column: "fitnessAge" },
];

export const BODY_COLUMNS: ReadonlyArray<ColumnMetric<BodyRow>> = [
  { code: "body.weight", column: "weightKg" },
  { code: "body.bmi", column: "bmi" },
  { code: "body.fat_pct", column: "bodyFatPct" },
  { code: "body.muscle", column: "muscleMassKg" },
  { code: "body.bone", column: "boneMassKg" },
  { code: "body.water_pct", column: "bodyWaterPct" },
  { code: "body.visceral_fat", column: "visceralFat" },
  { code: "body.metabolic_age", column: "metabolicAge" },
];

export const HR_PROFILE_COLUMNS: ReadonlyArray<ColumnMetric<HrProfileRow>> = [
  { code: "zones.hr_max", column: "hrMaxUsedBpm" },
  { code: "zones.hr_rest", column: "hrRestUsedBpm" },
  { code: "zones.lthr", column: "lthrBpm" },
  { code: "zones.method", column: "trainingMethod", text: true },
];

export const CYCLE_COLUMNS: ReadonlyArray<ColumnMetric<CycleRow>> = [{ code: "cycle.phase", column: "phase", text: true }];

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Số chữ số thập phân khi trả theo định dạng của danh mục (thời lượng, mốc giờ, số nguyên làm tròn phút hoặc đơn vị). */
const FORMAT_DIGITS: Record<string, number> = {
  duration: 0,
  clock: 0,
  integer: 0,
  steps: 0,
  bpm: 0,
  kcal: 0,
  distance: 0,
  decimal1: 1,
  ms: 1,
  brpm: 1,
  percent: 1,
  decimal2: 2,
  pace: 2,
};

/** Làm tròn theo định dạng hiển thị của mã; mã không phải số giữ nguyên. */
export function roundForCode(code: MetricCode, value: number): number {
  const digits = FORMAT_DIGITS[METRIC_CATALOG[code].format];
  if (digits === undefined) return value;
  const k = 10 ** digits;
  const rounded = Math.round(value * k) / k;
  return rounded === 0 ? 0 : rounded; // tránh -0 trong JSON
}

/** Đổi giá trị thô một cột theo đặc tả (giây → phút, mốc giờ) rồi làm tròn; không hữu hạn là `null`. */
export function convertColumnValue<R>(spec: Pick<ColumnMetric<R>, "code" | "secToMin" | "map">, raw: unknown): number | null {
  if (!finite(raw)) return null;
  let value = spec.secToMin ? raw / 60 : raw;
  if (spec.map) value = spec.map(value);
  return roundForCode(spec.code, value);
}

/** Giá trị của các mã từ một dòng (vắng dòng là `null` cho mọi mã). */
export function valuesFromRow<R>(
  row: R | null | undefined,
  columns: ReadonlyArray<ColumnMetric<R>>,
  ranges: ReadonlyArray<RangeMetric<R>> = [],
): Partial<Record<MetricCode, MetricInput>> {
  const out: Partial<Record<MetricCode, MetricInput>> = {};
  for (const spec of columns) {
    const raw = row ? row[spec.column] : null;
    if (spec.text) out[spec.code] = { text: typeof raw === "string" ? raw : null };
    else out[spec.code] = convertColumnValue(spec, raw);
  }
  for (const spec of ranges) {
    const low = row ? convertColumnValue({ code: spec.code, map: spec.map }, row[spec.low]) : null;
    const high = row ? convertColumnValue({ code: spec.code, map: spec.map }, row[spec.high]) : null;
    out[spec.code] = low === null || high === null ? null : { range: { low, high } };
  }
  return out;
}

/** Cột (drizzle) theo tên thuộc tính; tên sai là lỗi lập trình. */
export function columnOf(table: PgTable, name: string) {
  const column = (getTableColumns(table) as Record<string, ReturnType<typeof getTableColumns>[string]>)[name];
  if (!column) throw new Error(`metric-columns: bảng không có cột ${name}`);
  return column;
}

/**
 * Mã đã từng có giá trị (khác null) trong toàn bộ lịch sử của người dùng ở `table`: một truy vấn
 * `bool_or` cho mọi cột. Dùng cho luật `unsupported` (mã Garmin chưa từng có giá trị).
 */
export async function readEverSeen<R>(
  tx: UserTransaction,
  table: PgTable,
  userId: string,
  columns: ReadonlyArray<ColumnMetric<R>>,
  ranges: ReadonlyArray<RangeMetric<R>> = [],
): Promise<Set<MetricCode>> {
  const checks: Array<{ code: MetricCode; expr: SQL }> = [
    ...columns.map((c) => ({ code: c.code, expr: sql`bool_or(${columnOf(table, c.column)} is not null)` })),
    ...ranges.map((r) => ({
      code: r.code,
      expr: sql`bool_or(${columnOf(table, r.low)} is not null and ${columnOf(table, r.high)} is not null)`,
    })),
  ];
  const seen = new Set<MetricCode>();
  if (checks.length === 0) return seen;
  const userColumn = columnOf(table, "userId");
  const selected = sql.join(
    checks.map((c, i) => sql`${c.expr} as ${sql.raw(`c${i}`)}`),
    sql`, `,
  );
  const result = await tx.execute<Record<string, boolean | null>>(sql`select ${selected} from ${table} where ${eq(userColumn, userId)}`);
  const row = result.rows[0];
  checks.forEach((c, i) => {
    if (row?.[`c${i}`] === true) seen.add(c.code);
  });
  return seen;
}

/**
 * Luật `unsupported` cho người dùng: mã Garmin (`source` G) mà người dùng đã có dữ liệu đồng bộ nhưng mã
 * đó **chưa từng** có giá trị (ví dụ VO2 max của tài khoản chỉ đeo Cirqa) thành `unsupported`; mã đã có
 * lịch sử mà ngày đó trống giữ `no_data`. Người chưa có dữ liệu nào thì mọi mã là `no_data`, không coi là
 * thiết bị không hỗ trợ. Chỉ áp cho mã có trong `tracked` (mã có cột lưu); mã tự tính không áp.
 */
export function applyNeverSeen(
  values: Partial<Record<MetricCode, MetricInput>>,
  tracked: Iterable<MetricCode>,
  everSeen: ReadonlySet<MetricCode>,
  hasAnyData: boolean,
): Partial<Record<MetricCode, MetricInput>> {
  if (!hasAnyData) return values;
  const out = { ...values };
  for (const code of tracked) {
    if (METRIC_CATALOG[code].source === "G" && !everSeen.has(code)) out[code] = { status: "unsupported" };
  }
  return out;
}

export const codesOf = (...lists: ReadonlyArray<ReadonlyArray<{ code: MetricCode }>>): MetricCode[] =>
  lists.flatMap((list) => list.map((spec) => spec.code));

/** Số đã làm tròn theo định dạng của mã; vắng hoặc không hữu hạn là `null`. */
export const num = (code: MetricCode, v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : roundForCode(code, v);
