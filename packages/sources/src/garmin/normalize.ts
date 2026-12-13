// Chuẩn hoá payload thô của Garmin Personal API thành dòng của sáu bảng `daily_metrics`, `sleeps`,
// `hr_samples`, `activities`, `daily_vo2max` (theo khoảng ngày), `daily_fitness_age` (ngày cuối cửa sổ), và dòng `source_hr_profiles` (`normalizeGarminHrProfile`,
// không theo ngày). Hàm thuần: không đọc đồng hồ, không đọc môi trường, không gọi mạng;
// cùng đầu vào cho cùng đầu ra (thứ tự dòng ổn định), nên chuẩn hoá lại từ `raw_payloads` cho kết
// quả giống hệt. Quy tắc: docs/garmin-multi-device-rules.md, docs/database-schema.md, mục 2.1 của
// docs/health-metrics-formula-spec.md. Không gán 0 cho trường vắng: thiếu là `null` (hoặc không có dòng).
// Gộp hai thiết bị cùng tài khoản: nhóm Garmin đã gộp (giấc ngủ chính, HRV, nhịp nghỉ, bước chân, Body
// Battery) lấy nguyên; mẫu nhịp tim gộp theo `ts` bằng `mergeHrSamples`; mọi `activityId` đều lưu,
// bản ghi chính chọn lúc đọc (`selectPrimaryActivities` trong merge-devices.ts).
import { mergeHrSamples, type HrSampleCandidate } from "./merge-devices.js";

/** Một dòng `raw_payloads` đã lưu (chỉ các cột cần cho chuẩn hoá). */
export interface GarminRawPayloadRow {
  id: string;
  endpoint: string;
  /** `YYYY-MM-DD`, gồm cả hai đầu. */
  windowStart: string;
  windowEnd: string;
  /** JSON nguyên bản như đã lưu trong cột `payload`. */
  payload: unknown;
  /** Lần kéo gần nhất; payload kéo sau thắng khi hai payload cùng ghi một khoá. */
  fetchedAt: Date | string;
}

export interface NormalizedDailyMetric {
  metricDate: string;
  rawPayloadId: string;
  hrvNightAvgMs: number | null;
  /** HRV Status của Garmin cho đêm ngủ (`hrvSummary.status`), viết hoa: `BALANCED`, `UNBALANCED`, `LOW`, `POOR`. */
  hrvStatus: string | null;
  restingHrBpm: number | null;
  minHrBpm: number | null;
  maxHrBpm: number | null;
  steps: number | null;
  intensityMinutesModerate: number | null;
  intensityMinutesVigorous: number | null;
  stressAvg: number | null;
  bodyBatteryMax: number | null;
  bodyBatteryMin: number | null;
  bodyBatteryLatest: number | null;
  napSeconds: number | null;
  /** Stress cao nhất ngày (0–100); ngoài khoảng thì null. */
  stressMaxLevel: number | null;
  /** Thời gian theo mức stress của Garmin, giây (nguồn trả mili giây). */
  stressRestSeconds: number | null;
  stressLowSeconds: number | null;
  stressMediumSeconds: number | null;
  stressHighSeconds: number | null;
  stressActivitySeconds: number | null;
  stressUncategorizedSeconds: number | null;
  stressQualifier: string | null;
  /** Calo tiêu hao cả ngày, tổng, vận động và nghỉ (kcal); âm thì null. */
  caloriesTotal: number | null;
  caloriesActive: number | null;
  caloriesResting: number | null;
  /** Mục tiêu phút cường độ của tuần theo Garmin (phút, quy đổi vừa + 2 × mạnh); không dương thì null. */
  intensityMinutesGoal: number | null;
}

export interface NormalizedSleep {
  sleepDate: string;
  rawPayloadId: string;
  sleepStart: Date;
  sleepEnd: Date;
  asleepSeconds: number;
  deepSeconds: number | null;
  lightSeconds: number | null;
  remSeconds: number | null;
  awakeSeconds: number | null;
  awakeCount: number | null;
  avgRespirationBrpm: number | null;
  avgSpo2Pct: number | null;
  napSeconds: number | null;
  vendorScore: number | null;
}

export interface NormalizedHrSample {
  ts: Date;
  bpm: number;
  rawPayloadId: string;
}

export interface NormalizedActivity {
  sourceActivityId: string;
  rawPayloadId: string;
  activityType: string;
  name: string | null;
  startAt: Date;
  durationSeconds: number;
  distanceM: number | null;
  avgHrBpm: number | null;
  maxHrBpm: number | null;
  hrZone1Seconds: number | null;
  hrZone2Seconds: number | null;
  hrZone3Seconds: number | null;
  hrZone4Seconds: number | null;
  hrZone5Seconds: number | null;
  /** `activityTrainingLoad` của Garmin; âm thì null. */
  trainingLoad: number | null;
}

export interface NormalizedVo2Max {
  metricDate: string;
  rawPayloadId: string;
  vo2MaxPrecise: number | null;
  vo2MaxValue: number | null;
}

export interface NormalizedFitnessAge {
  metricDate: string;
  rawPayloadId: string;
  fitnessAge: number;
  chronologicalAge: number;
  previousFitnessAge: number | null;
  /** Ngày Garmin tính số này (`lastUpdated`). */
  sourceUpdatedDate: string | null;
}

export interface NormalizedGarminData {
  dailyMetrics: NormalizedDailyMetric[];
  sleeps: NormalizedSleep[];
  hrSamples: NormalizedHrSample[];
  activities: NormalizedActivity[];
  vo2Max: NormalizedVo2Max[];
  fitnessAge: NormalizedFitnessAge[];
}

/** Khoảng ngày lịch giờ Việt Nam `YYYY-MM-DD`, gồm hai đầu. */
export interface DateRange {
  from: string;
  to: string;
}

export interface NormalizeOptions {
  /**
   * Chỉ giữ dòng thuộc khoảng: `metric_date`, `sleep_date` trong khoảng; `hr_samples.ts`,
   * `activities.start_at` có ngày lịch giờ Việt Nam trong khoảng. Bỏ trống: giữ mọi dòng.
   */
  range?: DateRange;
}

/** Giờ Việt Nam: UTC+7, không có giờ mùa hè. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Ngày lịch giờ Việt Nam (`YYYY-MM-DD`) của một thời điểm. */
export function vietnamDateOf(instant: Date): string {
  return new Date(instant.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** `[00:00 ngày from, 00:00 ngày sau to)` giờ Việt Nam, dạng UTC. */
export function vietnamDayBounds(range: DateRange): { start: Date; end: Date } {
  const start = new Date(Date.parse(`${range.from}T00:00:00Z`) - VN_OFFSET_MS);
  const end = new Date(Date.parse(`${range.to}T00:00:00Z`) + 24 * 60 * 60 * 1000 - VN_OFFSET_MS);
  return { start, end };
}

/**
 * Thời điểm Garmin: số mili giây epoch, hoặc chuỗi `*GMT` không có hậu tố múi giờ
 * (`2026-11-10T23:10:15.0`, `2026-11-14 02:56:26`) hiểu là UTC. Sai hình thức thì `null`.
 */
export function parseGarminInstant(value: unknown): Date | null {
  if (typeof value === "number") return Number.isFinite(value) ? new Date(value) : null;
  if (typeof value !== "string") return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(value.trim());
  if (!m) return null;
  const ms = Date.parse(`${m[1]}T${m[2]}${m[3] ?? ""}${m[4] ?? "Z"}`);
  return Number.isNaN(ms) ? null : new Date(ms);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function pick(value: unknown, ...path: string[]): unknown {
  let cur: unknown = value;
  for (const key of path) {
    const rec = asRecord(cur);
    if (!rec) return undefined;
    cur = rec[key];
  }
  return cur;
}

/** Số hữu hạn hoặc `null`; không bao giờ đổi trường vắng thành 0. */
function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Như `num` nhưng làm tròn cho cột `integer` (Garmin có lúc trả `131.0`). */
function int(value: unknown): number | null {
  const n = num(value);
  return n === null ? null : Math.round(n);
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

const nonNegative = (n: number | null): number | null => (n !== null && n >= 0 ? n : null);
const positive = (n: number | null): number | null => (n !== null && n > 0 ? n : null);

/** Tuổi (năm) trong khoảng của CHECK bảng `daily_fitness_age`, làm tròn một chữ số thập phân; ngoài khoảng thì null. */
const ageYears = (n: number | null): number | null => (n !== null && n > 0 && n <= 120 ? Math.round(n * 10) / 10 : null);

/** Mili giây Garmin sang giây nguyên; âm hoặc vắng thì null. */
function secondsFromMillis(value: unknown): number | null {
  const n = num(value);
  return n !== null && n >= 0 ? Math.round(n / 1000) : null;
}

/** Số nguyên trong `[min, max]`, ngoài khoảng hoặc vắng thì null. */
function intIn(value: unknown, min: number, max: number): number | null {
  const n = int(value);
  return n !== null && n >= min && n <= max ? n : null;
}

function dateStr(value: unknown): string | null {
  return typeof value === "string" && DATE_RE.test(value) ? value : null;
}

const fetchedMs = (row: GarminRawPayloadRow): number =>
  row.fetchedAt instanceof Date ? row.fetchedAt.getTime() : Date.parse(row.fetchedAt);

/** Payload cũ trước, payload kéo sau cùng ghi đè (N3); hoà thì theo endpoint, ngày, id cho ổn định. */
function compareRows(a: GarminRawPayloadRow, b: GarminRawPayloadRow): number {
  return (
    fetchedMs(a) - fetchedMs(b) ||
    cmp(a.endpoint, b.endpoint) ||
    cmp(a.windowStart, b.windowStart) ||
    cmp(a.id, b.id)
  );
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// --- daily_metrics -----------------------------------------------------------------------------

type DailyField = Exclude<keyof NormalizedDailyMetric, "metricDate" | "rawPayloadId">;

/** Endpoint nào được chọn làm `raw_payload_id` của dòng ngày khi nhiều endpoint cùng góp. */
const DAILY_ENDPOINT_PRIORITY = ["daily-summaries", "heart-rate-daily", "hrv-daily", "sleep-daily"];

interface DailyContribution {
  endpoint: string;
  rawPayloadId: string;
  fields: Partial<Record<DailyField, number | string | null>>;
}

/**
 * Nguồn của từng trường theo thứ tự ưu tiên: nhịp tim lấy `heart-rate-daily` trước, thiếu thì
 * `daily-summaries` (cùng số ở 30/30 ngày spike); còn lại mỗi trường chỉ có một endpoint.
 */
const FIELD_ENDPOINT_PRIORITY: Partial<Record<DailyField, string[]>> = {
  restingHrBpm: ["heart-rate-daily", "daily-summaries"],
  minHrBpm: ["heart-rate-daily", "daily-summaries"],
  maxHrBpm: ["heart-rate-daily", "daily-summaries"],
};

const DAILY_FIELDS: DailyField[] = [
  "hrvNightAvgMs",
  "hrvStatus",
  "restingHrBpm",
  "minHrBpm",
  "maxHrBpm",
  "steps",
  "intensityMinutesModerate",
  "intensityMinutesVigorous",
  "stressAvg",
  "bodyBatteryMax",
  "bodyBatteryMin",
  "bodyBatteryLatest",
  "napSeconds",
  "stressMaxLevel",
  "stressRestSeconds",
  "stressLowSeconds",
  "stressMediumSeconds",
  "stressHighSeconds",
  "stressActivitySeconds",
  "stressUncategorizedSeconds",
  "stressQualifier",
  "caloriesTotal",
  "caloriesActive",
  "caloriesResting",
  "intensityMinutesGoal",
];

function dailySummaryItems(payload: unknown): unknown[] {
  const data = pick(payload, "data");
  if (Array.isArray(data)) return data;
  return Array.isArray(payload) ? payload : [];
}

function mergeDaily(date: string, contributions: DailyContribution[]): NormalizedDailyMetric | null {
  const row = { metricDate: date } as NormalizedDailyMetric;
  let hasValue = false;
  for (const field of DAILY_FIELDS) {
    const order = FIELD_ENDPOINT_PRIORITY[field];
    let value: number | string | null = null;
    if (order) {
      for (const endpoint of order) {
        // Đóng góp đã sắp theo thời gian kéo; trong cùng endpoint, bản sau thắng.
        const latest = contributions.filter((c) => c.endpoint === endpoint && c.fields[field] !== undefined).at(-1);
        const v = latest?.fields[field] ?? null;
        if (v !== null) {
          value = v;
          break;
        }
      }
    } else {
      const latest = contributions.filter((c) => c.fields[field] !== undefined).at(-1);
      value = latest?.fields[field] ?? null;
    }
    (row as unknown as Record<DailyField, number | string | null>)[field] = value;
    if (value !== null) hasValue = true;
  }
  if (!hasValue) return null;
  const owner = [...contributions].sort(
    (a, b) => DAILY_ENDPOINT_PRIORITY.indexOf(a.endpoint) - DAILY_ENDPOINT_PRIORITY.indexOf(b.endpoint),
  );
  // Trong endpoint ưu tiên nhất, lấy payload kéo sau cùng (sort ổn định giữ thứ tự thời gian).
  const best = owner.filter((c) => c.endpoint === owner[0]!.endpoint).at(-1)!;
  row.rawPayloadId = best.rawPayloadId;
  return row;
}

// --- payload theo khoảng ------------------------------------------------------------------------

/** Endpoint một payload phủ nhiều ngày: payload kéo sau là bản đầy đủ của mọi ngày trong cửa sổ của nó. */
const WINDOW_ENDPOINTS = new Set(["daily-summaries", "activities-search", "vo2max"]);

/**
 * Phần tử ngày `date` của payload theo khoảng ở `rows[index]` đã bị thay: một payload cùng endpoint kéo
 * sau có cửa sổ chứa `date`. Payload kéo sau không còn phần tử đó (buổi tập bị xoá trên Garmin) thì
 * phần tử cũ không quay lại từ payload cũ chồng ngày.
 */
function supersededLater(rows: readonly GarminRawPayloadRow[], index: number, date: string | null): boolean {
  if (!date) return false;
  const endpoint = rows[index]!.endpoint;
  for (let j = index + 1; j < rows.length; j++) {
    const later = rows[j]!;
    if (later.endpoint === endpoint && later.windowStart <= date && date <= later.windowEnd) return true;
  }
  return false;
}

/** Ngày Garmin dùng để lọc buổi tập theo khoảng: ngày của `startTimeLocal`, thiếu thì ngày Việt Nam của giờ bắt đầu. */
function activityWindowDate(item: unknown, startAt: Date): string {
  const local = pick(item, "startTimeLocal");
  return (typeof local === "string" ? dateStr(local.slice(0, 10)) : null) ?? vietnamDateOf(startAt);
}

// --- chuẩn hoá ---------------------------------------------------------------------------------

/**
 * Chuẩn hoá các dòng `raw_payloads` của Garmin. Endpoint lạ bị bỏ qua; payload sai hình thức thì
 * phần sai bị bỏ, không ném lỗi. Đầu ra sắp theo khoá chống trùng của từng bảng. Với payload theo
 * khoảng (`daily-summaries`, `activities-search`), mỗi ngày lấy từ payload kéo sau cùng có cửa sổ chứa
 * ngày đó: phần tử đã biến mất khỏi nguồn không được payload cũ chồng ngày đưa trở lại.
 */
export function normalizeGarmin(
  rawPayloads: readonly GarminRawPayloadRow[],
  options: NormalizeOptions = {},
): NormalizedGarminData {
  const rows = [...rawPayloads].sort(compareRows);
  const daily = new Map<string, DailyContribution[]>();
  const sleeps = new Map<string, NormalizedSleep>();
  // Theo thứ tự payload cũ trước; `mergeHrSamples` giữ mẫu đến sau cho mỗi `ts`.
  const hrCandidates: Array<HrSampleCandidate & { rawPayloadId: string }> = [];
  const activities = new Map<string, NormalizedActivity>();
  const vo2Max = new Map<string, NormalizedVo2Max>();
  const fitnessAge = new Map<string, NormalizedFitnessAge>();

  const contribute = (date: string | null, c: DailyContribution) => {
    if (!date) return;
    const list = daily.get(date) ?? [];
    list.push(c);
    daily.set(date, list);
  };

  for (const [index, row] of rows.entries()) {
    const p = row.payload;
    const superseded = (date: string | null) => WINDOW_ENDPOINTS.has(row.endpoint) && supersededLater(rows, index, date);
    switch (row.endpoint) {
      case "daily-summaries":
        for (const item of dailySummaryItems(p)) {
          const calendarDate = dateStr(pick(item, "calendarDate"));
          if (superseded(calendarDate)) continue;
          contribute(calendarDate, {
            endpoint: row.endpoint,
            rawPayloadId: row.id,
            fields: {
              restingHrBpm: int(pick(item, "heartRate", "restingValue")),
              minHrBpm: int(pick(item, "heartRate", "minValue")),
              maxHrBpm: int(pick(item, "heartRate", "maxValue")),
              steps: int(pick(item, "movement", "steps", "value")),
              intensityMinutesModerate: int(pick(item, "intensityMinutes", "moderate")),
              intensityMinutesVigorous: int(pick(item, "intensityMinutes", "vigorous")),
              stressAvg: int(pick(item, "stress", "avgLevel")),
              stressMaxLevel: intIn(pick(item, "stress", "maxLevel"), 0, 100),
              stressRestSeconds: secondsFromMillis(pick(item, "stress", "restDurationInMillis")),
              stressLowSeconds: secondsFromMillis(pick(item, "stress", "lowStressDurationInMillis")),
              stressMediumSeconds: secondsFromMillis(pick(item, "stress", "mediumStressDurationInMillis")),
              stressHighSeconds: secondsFromMillis(pick(item, "stress", "highStressDurationInMillis")),
              stressActivitySeconds: secondsFromMillis(pick(item, "stress", "activityDurationInMillis")),
              stressUncategorizedSeconds: secondsFromMillis(pick(item, "stress", "uncategorizedDurationInMillis")),
              stressQualifier: str(pick(item, "stress", "qualifier")),
              caloriesTotal: nonNegative(int(pick(item, "calories", "burnedTotal"))),
              caloriesActive: nonNegative(int(pick(item, "calories", "burnedActive"))),
              caloriesResting: nonNegative(int(pick(item, "calories", "burnedResting"))),
              intensityMinutesGoal: positive(int(pick(item, "intensityMinutes", "goal"))),
              bodyBatteryMax: int(pick(item, "bodyBattery", "maxValue")),
              bodyBatteryMin: int(pick(item, "bodyBattery", "minValue")),
              bodyBatteryLatest: int(pick(item, "bodyBattery", "latestValue")),
            },
          });
        }
        break;

      case "heart-rate-daily": {
        contribute(dateStr(pick(p, "calendarDate")) ?? row.windowStart, {
          endpoint: row.endpoint,
          rawPayloadId: row.id,
          fields: {
            restingHrBpm: int(pick(p, "restingHeartRate")),
            minHrBpm: int(pick(p, "minHeartRate")),
            maxHrBpm: int(pick(p, "maxHeartRate")),
          },
        });
        const values = pick(p, "heartRateValues");
        if (Array.isArray(values)) {
          for (const sample of values) {
            if (!Array.isArray(sample)) continue;
            const ts = parseGarminInstant(sample[0]);
            if (!ts) continue;
            hrCandidates.push({ ts, bpm: int(sample[1]), rawPayloadId: row.id });
          }
        }
        break;
      }

      case "hrv-daily": {
        // HRV đêm gắn vào ngày thức dậy của giấc ngủ chính (cùng cách tính `sleep_date`).
        const wake = parseGarminInstant(pick(p, "sleepEndTimestampGMT"));
        const date = wake
          ? vietnamDateOf(wake)
          : (dateStr(pick(p, "hrvSummary", "calendarDate")) ?? row.windowStart);
        contribute(date, {
          endpoint: row.endpoint,
          rawPayloadId: row.id,
          fields: {
            hrvNightAvgMs: num(pick(p, "hrvSummary", "lastNightAvg")),
            hrvStatus: str(pick(p, "hrvSummary", "status"))?.trim().toUpperCase() ?? null,
          },
        });
        break;
      }

      case "sleep-daily": {
        const asleep = int(pick(p, "sleepTimeSeconds"));
        const nap = int(pick(p, "napTimeSeconds"));
        const start = parseGarminInstant(pick(p, "sleepStartTimestampGMT"));
        const end = parseGarminInstant(pick(p, "sleepEndTimestampGMT"));
        const hasMainSleep = asleep !== null && asleep >= 0 && start !== null && end !== null && end > start;
        if (hasMainSleep) {
          const sleepDate = vietnamDateOf(end);
          sleeps.set(sleepDate, {
            sleepDate,
            rawPayloadId: row.id,
            sleepStart: start,
            sleepEnd: end,
            asleepSeconds: asleep,
            deepSeconds: int(pick(p, "deepSleepSeconds")),
            lightSeconds: int(pick(p, "lightSleepSeconds")),
            remSeconds: int(pick(p, "remSleepSeconds")),
            awakeSeconds: int(pick(p, "awakeSleepSeconds")),
            awakeCount: int(pick(p, "awakeCount")),
            avgRespirationBrpm: num(pick(p, "averageRespirationValue")),
            avgSpo2Pct: num(pick(p, "averageSpO2Value")),
            napSeconds: nap !== null && nap >= 0 ? nap : null,
            vendorScore: int(pick(p, "sleepScores", "overall", "value")),
          });
        } else if (nap !== null && nap >= 0) {
          // Ngày không có giấc ngủ chính: ngủ trưa lưu ở `daily_metrics.nap_seconds`.
          contribute(dateStr(pick(p, "calendarDate")) ?? row.windowStart, {
            endpoint: row.endpoint,
            rawPayloadId: row.id,
            fields: { napSeconds: nap },
          });
        }
        break;
      }

      case "activities-search": {
        const list = Array.isArray(p) ? p : [];
        for (const item of list) {
          const idValue = pick(item, "activityId");
          const sourceActivityId =
            typeof idValue === "number" && Number.isSafeInteger(idValue) ? String(idValue) : str(idValue);
          const startAt =
            parseGarminInstant(pick(item, "startTimeGMT")) ?? parseGarminInstant(pick(item, "beginTimestamp"));
          const duration = num(pick(item, "duration"));
          if (!sourceActivityId || !startAt || duration === null || duration < 0) continue;
          if (superseded(activityWindowDate(item, startAt))) continue;
          activities.set(sourceActivityId, {
            sourceActivityId,
            rawPayloadId: row.id,
            activityType: str(pick(item, "activityType", "typeKey")) ?? "unknown",
            name: str(pick(item, "activityName")),
            startAt,
            durationSeconds: duration,
            distanceM: num(pick(item, "distance")),
            avgHrBpm: int(pick(item, "averageHR")),
            maxHrBpm: int(pick(item, "maxHR")),
            hrZone1Seconds: num(pick(item, "hrTimeInZone_1")),
            hrZone2Seconds: num(pick(item, "hrTimeInZone_2")),
            hrZone3Seconds: num(pick(item, "hrTimeInZone_3")),
            hrZone4Seconds: num(pick(item, "hrTimeInZone_4")),
            hrZone5Seconds: num(pick(item, "hrTimeInZone_5")),
            trainingLoad: nonNegative(num(pick(item, "activityTrainingLoad"))),
          });
        }
        break;
      }

      case "vo2max": {
        // Mỗi phần tử `{ generic: { calendarDate, vo2MaxPreciseValue, vo2MaxValue, … }, cycling }`; chỉ đọc `generic`.
        for (const item of Array.isArray(p) ? p : []) {
          const metricDate = dateStr(pick(item, "generic", "calendarDate"));
          if (!metricDate || superseded(metricDate)) continue;
          const vo2MaxPrecise = positive(num(pick(item, "generic", "vo2MaxPreciseValue")));
          const vo2MaxValue = positive(int(pick(item, "generic", "vo2MaxValue")));
          if (vo2MaxPrecise === null && vo2MaxValue === null) continue;
          vo2Max.set(metricDate, { metricDate, rawPayloadId: row.id, vo2MaxPrecise, vo2MaxValue });
        }
        break;
      }

      case "fitness-age": {
        // Một payload cho ngày cuối cửa sổ: `{ fitnessAge, chronologicalAge, previousFitnessAge, lastUpdated }`.
        // Thiếu tuổi thể lực hoặc tuổi thật thì không có dòng; ngoài khoảng của CHECK bảng thì bỏ.
        const metricDate = row.windowStart === row.windowEnd ? dateStr(row.windowEnd) : null;
        const fitness = ageYears(num(pick(p, "fitnessAge")));
        const chronological = int(pick(p, "chronologicalAge"));
        if (!metricDate || fitness === null || chronological === null || chronological < 1 || chronological > 120) break;
        const previous = ageYears(num(pick(p, "previousFitnessAge")));
        const updated = pick(p, "lastUpdated");
        fitnessAge.set(metricDate, {
          metricDate,
          rawPayloadId: row.id,
          fitnessAge: fitness,
          chronologicalAge: chronological,
          previousFitnessAge: previous,
          sourceUpdatedDate: typeof updated === "string" ? dateStr(updated.slice(0, 10)) : null,
        });
        break;
      }

      default:
        break;
    }
  }

  const range = options.range;
  const inDateRange = (d: string) => !range || (d >= range.from && d <= range.to);
  const bounds = range ? vietnamDayBounds(range) : null;
  const inInstantRange = (t: Date) => !bounds || (t >= bounds.start && t < bounds.end);

  const dailyMetrics: NormalizedDailyMetric[] = [];
  for (const date of [...daily.keys()].sort()) {
    if (!inDateRange(date)) continue;
    const merged = mergeDaily(date, daily.get(date)!);
    if (merged) dailyMetrics.push(merged);
  }

  return {
    dailyMetrics,
    sleeps: [...sleeps.values()].filter((s) => inDateRange(s.sleepDate)).sort((a, b) => cmp(a.sleepDate, b.sleepDate)),
    hrSamples: mergeHrSamples(hrCandidates)
      .filter((s) => inInstantRange(s.ts))
      .map((s): NormalizedHrSample => ({ ts: s.ts, bpm: s.bpm, rawPayloadId: s.rawPayloadId })),
    activities: [...activities.values()]
      .filter((a) => inInstantRange(a.startAt))
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || cmp(a.sourceActivityId, b.sourceActivityId)),
    vo2Max: [...vo2Max.values()].filter((v) => inDateRange(v.metricDate)).sort((a, b) => cmp(a.metricDate, b.metricDate)),
    fitnessAge: [...fitnessAge.values()]
      .filter((v) => inDateRange(v.metricDate))
      .sort((a, b) => cmp(a.metricDate, b.metricDate)),
  };
}

// --- source_hr_profiles -------------------------------------------------------------------------

/** Endpoint tĩnh chứa HRmax và vùng nhịp tim người dùng đặt trên Garmin. */
export const HR_ZONES_ENDPOINT = "heart-rate-zones";

/**
 * Khoảng nhịp/phút hợp lý của từng trường hồ sơ nhịp tim, gồm hai đầu. Giá trị ngoài khoảng thành null
 * để tầng tính điểm dùng mặc định (Spec §6.1: Tanaka; §8: Karvonen). Phải khớp CHECK của bảng
 * `source_hr_profiles` (migration 0010).
 */
export const HR_PROFILE_BPM_RANGES = {
  hrMax: { min: 100, max: 240 },
  hrRest: { min: 25, max: 120 },
  lthr: { min: 80, max: 240 },
  zoneFloor: { min: 30, max: 240 },
} as const;

export interface NormalizedHrProfile {
  rawPayloadId: string;
  hrMaxUsedBpm: number | null;
  hrRestUsedBpm: number | null;
  lthrBpm: number | null;
  zone1FloorBpm: number | null;
  zone2FloorBpm: number | null;
  zone3FloorBpm: number | null;
  zone4FloorBpm: number | null;
  zone5FloorBpm: number | null;
}

/** Số nguyên trong `[min, max]`, ngoài khoảng hoặc vắng thì `null`. */
function bpmIn(value: unknown, range: { min: number; max: number }): number | null {
  const n = int(value);
  return n !== null && n >= range.min && n <= range.max ? n : null;
}

/**
 * Bộ vùng dùng cho cả ngày. Garmin trả một bộ cho mỗi môn (`sport`: `DEFAULT`, `RUNNING`, `CYCLING`, …).
 * Quy tắc chọn: bộ `sport = "DEFAULT"`; không có thì bộ chung (`sport` null hoặc vắng); không có cả hai
 * thì không chọn bộ nào. Không lấy bộ của một môn cụ thể vì Strain tính nhịp tim cả ngày, không riêng
 * buổi chạy hay đạp xe.
 */
function pickGeneralZoneSet(payload: unknown): Record<string, unknown> | null {
  if (!Array.isArray(payload)) return null;
  const sets = payload.map(asRecord).filter((r): r is Record<string, unknown> => r !== null);
  return (
    sets.find((r) => r.sport === "DEFAULT") ??
    sets.find((r) => r.sport === null || r.sport === undefined) ??
    null
  );
}

/**
 * Chuẩn hoá hồ sơ nhịp tim từ các dòng `raw_payloads` `heart-rate-zones` (dòng endpoint khác bị bỏ qua).
 * Dòng kéo sau cùng thắng (hoà thì theo `window_start`, `id`). Trả `null` khi không có dòng nào hoặc dòng
 * mới nhất không có bộ `DEFAULT` hay bộ chung. Trường vắng hay ngoài `HR_PROFILE_BPM_RANGES` thành null;
 * năm mốc vùng không tăng dần thì cả năm mốc thành null (vùng hỏng không dùng được), các trường khác giữ.
 */
export function normalizeGarminHrProfile(rawPayloads: readonly GarminRawPayloadRow[]): NormalizedHrProfile | null {
  const latest = rawPayloads.filter((r) => r.endpoint === HR_ZONES_ENDPOINT).sort(compareRows).at(-1);
  if (!latest) return null;
  const set = pickGeneralZoneSet(latest.payload);
  if (!set) return null;
  const floors = [1, 2, 3, 4, 5].map((i) => bpmIn(set[`zone${i}Floor`], HR_PROFILE_BPM_RANGES.zoneFloor));
  const present = floors.filter((f): f is number => f !== null);
  const ascending = present.every((f, i) => i === 0 || f > present[i - 1]!);
  const floor = (i: number) => (ascending ? floors[i]! : null);
  return {
    rawPayloadId: latest.id,
    hrMaxUsedBpm: bpmIn(set.maxHeartRateUsed, HR_PROFILE_BPM_RANGES.hrMax),
    hrRestUsedBpm: bpmIn(set.restingHeartRateUsed, HR_PROFILE_BPM_RANGES.hrRest),
    lthrBpm: bpmIn(set.lactateThresholdHeartRateUsed, HR_PROFILE_BPM_RANGES.lthr),
    zone1FloorBpm: floor(0),
    zone2FloorBpm: floor(1),
    zone3FloorBpm: floor(2),
    zone4FloorBpm: floor(3),
    zone5FloorBpm: floor(4),
  };
}
