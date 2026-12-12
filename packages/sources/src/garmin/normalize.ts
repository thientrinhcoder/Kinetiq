// Chuẩn hoá payload thô của Garmin Personal API thành dòng của chín bảng theo khoảng ngày
// (`daily_metrics`, `sleeps`, `hr_samples`, `activities`, `day_series`, `activity_details`,
// `fitness_metrics`, `body_measurements`, `cycle_days`) và dòng `source_hr_profiles`
// (`normalizeGarminHrProfile`, không theo ngày). Hàm thuần: không đọc đồng hồ, không đọc môi trường,
// không gọi mạng; cùng đầu vào cho cùng đầu ra (thứ tự dòng ổn định), nên chuẩn hoá lại từ `raw_payloads`
// cho kết quả giống hệt. Quy tắc: docs/garmin-multi-device-rules.md, docs/database-schema.md, mục 2.1 của
// docs/health-metrics-formula-spec.md. Không gán 0 cho trường vắng: thiếu là `null` (hoặc không có dòng).
// Không đọc toạ độ, địa danh hay đường chạy của buổi tập (chốt sản phẩm: không lưu toạ độ).
// Gộp hai thiết bị cùng tài khoản: nhóm Garmin đã gộp (giấc ngủ chính, HRV, nhịp nghỉ, bước chân, Body
// Battery) lấy nguyên; mẫu nhịp tim gộp theo `ts` bằng `mergeHrSamples`; mọi `activityId` đều lưu,
// bản ghi chính chọn lúc đọc (`selectPrimaryActivities` trong merge-devices.ts).
import { activityIdOfDetailEndpoint } from "./endpoints.js";
import { mergeHrSamples, type HrSampleCandidate } from "./merge-devices.js";
import { buildActivityDetail } from "./normalize-activity-detail.js";
import { bodyMeasurementOf, cycleDaysOf, descriptorIndex, napIntervals, seriesPoints, weightDays } from "./normalize-body.js";
import {
  asRecord,
  cmp,
  dateStr,
  first,
  int,
  list,
  msToSeconds,
  nonNeg,
  nonNegInt,
  num,
  parseGarminInstant,
  pick,
  str,
  vietnamDateOf,
  vietnamDayBounds,
  type DateRange,
} from "./normalize-helpers.js";
import type {
  BodyBatteryEvent,
  DaySeriesKind,
  NormalizedActivity,
  NormalizedBodyMeasurement,
  NormalizedCycleDay,
  NormalizedDailyMetric,
  NormalizedDaySeries,
  NormalizedFitnessMetric,
  NormalizedGarminData,
  NormalizedSleep,
} from "./normalize-types.js";

export * from "./normalize-types.js";
export { parseGarminInstant, vietnamDateOf, vietnamDayBounds, type DateRange } from "./normalize-helpers.js";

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

export interface NormalizeOptions {
  /**
   * Chỉ giữ dòng thuộc khoảng: cột ngày (`metric_date`, `sleep_date`, `measure_date`, `cycle_date`) trong
   * khoảng; `hr_samples.ts`, `start_at` của buổi tập có ngày lịch giờ Việt Nam trong khoảng. Bỏ trống:
   * giữ mọi dòng.
   */
  range?: DateRange;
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

// --- gộp đóng góp của nhiều endpoint vào một dòng theo ngày --------------------------------------

type FieldValue = number | string | BodyBatteryEvent[] | null;

interface Contribution<F extends string> {
  endpoint: string;
  rawPayloadId: string;
  fields: Partial<Record<F, FieldValue>>;
}

interface MergeRule<F extends string> {
  fields: readonly F[];
  /** Endpoint được chọn làm `raw_payload_id` khi nhiều endpoint cùng góp, ưu tiên trước. */
  ownerPriority: readonly string[];
  /** Trường có nhiều nguồn: lấy giá trị khác null đầu tiên theo thứ tự endpoint. */
  fieldPriority: Partial<Record<F, readonly string[]>>;
}

/**
 * Gộp các đóng góp (đã sắp theo thời gian kéo) của một ngày: trường có thứ tự ưu tiên lấy giá trị khác
 * null đầu tiên; trường một nguồn lấy đóng góp sau cùng có khoá đó. Mọi trường null thì `null`.
 */
function mergeContributions<F extends string>(
  rule: MergeRule<F>,
  contributions: readonly Contribution<F>[],
): { values: Record<F, FieldValue>; rawPayloadId: string } | null {
  const values = {} as Record<F, FieldValue>;
  let hasValue = false;
  for (const field of rule.fields) {
    const order = rule.fieldPriority[field];
    let value: FieldValue = null;
    if (order) {
      for (const endpoint of order) {
        const latest = contributions.filter((c) => c.endpoint === endpoint && c.fields[field] !== undefined).at(-1);
        const v = latest?.fields[field] ?? null;
        if (v !== null) {
          value = v;
          break;
        }
      }
    } else {
      value = contributions.filter((c) => c.fields[field] !== undefined).at(-1)?.fields[field] ?? null;
    }
    values[field] = value;
    if (value !== null) hasValue = true;
  }
  if (!hasValue) return null;
  const rank = (endpoint: string) => {
    const i = rule.ownerPriority.indexOf(endpoint);
    return i === -1 ? rule.ownerPriority.length : i;
  };
  const owner = [...contributions].sort((a, b) => rank(a.endpoint) - rank(b.endpoint));
  // Trong endpoint ưu tiên nhất, lấy payload kéo sau cùng (sort ổn định giữ thứ tự thời gian).
  const best = owner.filter((c) => c.endpoint === owner[0]!.endpoint).at(-1)!;
  return { values, rawPayloadId: best.rawPayloadId };
}

class ContributionsByDate<F extends string> {
  readonly byDate = new Map<string, Contribution<F>[]>();

  add(date: string | null, c: Contribution<F>): void {
    if (!date) return;
    const list = this.byDate.get(date) ?? [];
    list.push(c);
    this.byDate.set(date, list);
  }
}

// --- daily_metrics -----------------------------------------------------------------------------

type DailyField = Exclude<keyof NormalizedDailyMetric, "metricDate" | "rawPayloadId">;

const DAILY_FIELDS = [
  "hrvNightAvgMs",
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
  "stepsGoal",
  "distanceM",
  "floorsUp",
  "floorsDown",
  "kcalActive",
  "kcalResting",
  "kcalTotal",
  "intensityMinutesGoal",
  "waterMl",
  "waterGoalMl",
  "stressMax",
  "stressRestSeconds",
  "stressLowSeconds",
  "stressMediumSeconds",
  "stressHighSeconds",
  "stressActivitySeconds",
  "stressUncategorizedSeconds",
  "stressQualifier",
  "bodyBatteryCharged",
  "bodyBatteryDrained",
  "bodyBatteryEvents",
  "respAvgBrpm",
  "respMinBrpm",
  "respMaxBrpm",
  "restingHr7dBpm",
  "abnormalHrThresholdBpm",
  "hrvNight5minHighMs",
  "hrvWeeklyAvgMs",
  "hrvBaselineLowUpperMs",
  "hrvBaselineBalancedLowMs",
  "hrvBaselineBalancedUpperMs",
  "hrvStatus",
  "spo2AvgPct",
  "spo2MinPct",
  "spo2LatestPct",
  "spo2SleepAvgPct",
  "spo2Avg7dPct",
  "sleepNeedBaselineMin",
  "sleepNeedActualMin",
  "sleepNeedNextMin",
  "bedtimeWindowStartMin",
  "bedtimeWindowEndMin",
  "circadianWindowStartMin",
  "circadianWindowMidpointMin",
  "circadianWindowEndMin",
  "circadianLastMidpointMin",
  "circadianStatus",
] as const satisfies readonly DailyField[];

const SUMMARY_THEN_STRESS = ["daily-summaries", "daily-stress"] as const;
const SUMMARY_THEN_BODY_BATTERY = ["daily-summaries", "body-battery"] as const;
const SPO2_THEN_SUMMARY = ["spo2-daily", "daily-summaries"] as const;

const DAILY_RULE: MergeRule<DailyField> = {
  fields: DAILY_FIELDS,
  ownerPriority: ["daily-summaries", "heart-rate-daily", "hrv-daily", "sleep-daily", "spo2-daily", "daily-stress", "body-battery"],
  // Nhịp tim lấy `heart-rate-daily` trước (cùng số với `daily-summaries` ở 30/30 ngày spike); stress
  // `daily-summaries` trước rồi `daily-stress`; Body Battery nạp/tiêu `daily-summaries` trước rồi
  // `body-battery`; SpO2 ngày `spo2-daily` trước rồi `daily-summaries.pulseOx`.
  fieldPriority: {
    restingHrBpm: ["heart-rate-daily", "daily-summaries"],
    minHrBpm: ["heart-rate-daily", "daily-summaries"],
    maxHrBpm: ["heart-rate-daily", "daily-summaries"],
    stressAvg: SUMMARY_THEN_STRESS,
    stressRestSeconds: SUMMARY_THEN_STRESS,
    stressLowSeconds: SUMMARY_THEN_STRESS,
    stressMediumSeconds: SUMMARY_THEN_STRESS,
    stressHighSeconds: SUMMARY_THEN_STRESS,
    bodyBatteryCharged: SUMMARY_THEN_BODY_BATTERY,
    bodyBatteryDrained: SUMMARY_THEN_BODY_BATTERY,
    bodyBatteryEvents: SUMMARY_THEN_BODY_BATTERY,
    spo2AvgPct: SPO2_THEN_SUMMARY,
    spo2MinPct: SPO2_THEN_SUMMARY,
    spo2LatestPct: SPO2_THEN_SUMMARY,
  },
};

function dailySummaryItems(payload: unknown): unknown[] {
  const data = pick(payload, "data");
  if (Array.isArray(data)) return data;
  return Array.isArray(payload) ? payload : [];
}

/** Sự kiện Body Battery; `null` khi payload không có mảng sự kiện (khác với mảng rỗng: ngày không có sự kiện). */
function bodyBatteryEvents(events: unknown, durationKey: string): BodyBatteryEvent[] | null {
  if (!Array.isArray(events)) return null;
  const out: BodyBatteryEvent[] = [];
  for (const e of events) {
    const type = str(pick(e, "eventType"));
    const startAt = parseGarminInstant(pick(e, "eventStartTimeGmt"));
    if (!type || !startAt) continue;
    out.push({
      type,
      startAt: startAt.toISOString(),
      durationSec: msToSeconds(pick(e, durationKey)),
      impact: int(pick(e, "bodyBatteryImpact")),
    });
  }
  return out.sort((a, b) => cmp(a.startAt, b.startAt) || cmp(a.type, b.type));
}

function dailySummaryFields(item: unknown): Partial<Record<DailyField, FieldValue>> {
  const stress = (key: string) => msToSeconds(pick(item, "stress", key));
  return {
    restingHrBpm: int(pick(item, "heartRate", "restingValue")),
    minHrBpm: int(pick(item, "heartRate", "minValue")),
    maxHrBpm: int(pick(item, "heartRate", "maxValue")),
    steps: int(pick(item, "movement", "steps", "value")),
    stepsGoal: int(pick(item, "movement", "steps", "goal")),
    distanceM: num(pick(item, "movement", "steps", "distanceInMeters")),
    floorsUp: num(pick(item, "movement", "floorsAscended", "value")),
    floorsDown: num(pick(item, "movement", "floorsDescended", "value")),
    kcalActive: int(pick(item, "calories", "burnedActive")),
    kcalResting: int(pick(item, "calories", "burnedResting")),
    kcalTotal: int(pick(item, "calories", "burnedTotal")),
    intensityMinutesModerate: int(pick(item, "intensityMinutes", "moderate")),
    intensityMinutesVigorous: int(pick(item, "intensityMinutes", "vigorous")),
    intensityMinutesGoal: int(pick(item, "intensityMinutes", "goal")),
    waterMl: int(pick(item, "hydration", "consumedInMl")),
    waterGoalMl: int(pick(item, "hydration", "goalInMl")),
    stressAvg: nonNegInt(pick(item, "stress", "avgLevel")),
    stressMax: nonNegInt(pick(item, "stress", "maxLevel")),
    stressRestSeconds: stress("restDurationInMillis"),
    stressLowSeconds: stress("lowStressDurationInMillis"),
    stressMediumSeconds: stress("mediumStressDurationInMillis"),
    stressHighSeconds: stress("highStressDurationInMillis"),
    stressActivitySeconds: stress("activityDurationInMillis"),
    stressUncategorizedSeconds: stress("uncategorizedDurationInMillis"),
    stressQualifier: str(pick(item, "stress", "qualifier")),
    bodyBatteryMax: int(pick(item, "bodyBattery", "maxValue")),
    bodyBatteryMin: int(pick(item, "bodyBattery", "minValue")),
    bodyBatteryLatest: int(pick(item, "bodyBattery", "latestValue")),
    bodyBatteryCharged: int(pick(item, "bodyBattery", "chargedValue")),
    bodyBatteryDrained: int(pick(item, "bodyBattery", "drainedValue")),
    bodyBatteryEvents: bodyBatteryEvents(pick(item, "bodyBattery", "activityEvents"), "durationInMillis"),
    respAvgBrpm: nonNeg(pick(item, "respiration", "avgValue")),
    respMinBrpm: nonNeg(pick(item, "respiration", "minValue")),
    respMaxBrpm: nonNeg(pick(item, "respiration", "maxValue")),
    spo2AvgPct: nonNeg(pick(item, "pulseOx", "avgValue")),
    spo2MinPct: nonNeg(pick(item, "pulseOx", "minValue")),
    spo2LatestPct: nonNeg(pick(item, "pulseOx", "latestValue")),
  };
}

// --- fitness_metrics ----------------------------------------------------------------------------

type FitnessField = Exclude<keyof NormalizedFitnessMetric, "metricDate" | "rawPayloadId">;

const FITNESS_RULE: MergeRule<FitnessField> = {
  fields: [
    "vo2max",
    "vo2maxCycling",
    "fitnessAge",
    "fitnessAgePrevious",
    "chronologicalAge",
    "fitnessAgeBmi",
    "fitnessAgeRhrBpm",
    "vigorousDaysAvg",
    "vigorousMinutesAvg",
  ],
  ownerPriority: ["vo2max", "fitness-age"],
  fieldPriority: {},
};

/** VO2 max chính xác (`vo2MaxPreciseValue`), thiếu thì số làm tròn (`vo2MaxValue`); ≤ 0 là không có. */
function vo2maxOf(entry: unknown): number | null {
  const v = first(num(pick(entry, "vo2MaxPreciseValue")), num(pick(entry, "vo2MaxValue")));
  return v !== null && v > 0 ? v : null;
}

// --- payload theo khoảng ------------------------------------------------------------------------

/** Endpoint một payload phủ nhiều ngày: payload kéo sau là bản đầy đủ của mọi ngày trong cửa sổ của nó. */
const WINDOW_ENDPOINTS = new Set([
  "daily-summaries",
  "daily-stress",
  "body-battery",
  "sleep-summaries",
  "activities-search",
  "vo2max",
  "weight",
]);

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

// --- buổi tập -----------------------------------------------------------------------------------

/** `activityId` dạng chuỗi; số không an toàn hay vắng thì `null`. */
export function activitySourceId(item: unknown): string | null {
  const idValue = pick(item, "activityId");
  return typeof idValue === "number" && Number.isSafeInteger(idValue) ? String(idValue) : str(idValue);
}

/** Giờ bắt đầu buổi tập: `startTimeGMT`, thiếu thì `beginTimestamp` mili giây. */
export function activityStartAt(item: unknown): Date | null {
  return parseGarminInstant(pick(item, "startTimeGMT")) ?? parseGarminInstant(pick(item, "beginTimestamp"));
}

/** Ngày Garmin dùng để lọc buổi tập theo khoảng: ngày của `startTimeLocal`, thiếu thì ngày Việt Nam của giờ bắt đầu. */
export function activityWindowDate(item: unknown, startAt: Date): string {
  const local = pick(item, "startTimeLocal");
  return (typeof local === "string" ? dateStr(local.slice(0, 10)) : null) ?? vietnamDateOf(startAt);
}

// --- chuẩn hoá ---------------------------------------------------------------------------------

/**
 * Chuẩn hoá các dòng `raw_payloads` của Garmin. Endpoint lạ bị bỏ qua; payload sai hình thức thì
 * phần sai bị bỏ, không ném lỗi. Đầu ra sắp theo khoá chống trùng của từng bảng. Với payload theo
 * khoảng (`WINDOW_ENDPOINTS`), mỗi ngày lấy từ payload kéo sau cùng có cửa sổ chứa ngày đó: phần tử đã
 * biến mất khỏi nguồn không được payload cũ chồng ngày đưa trở lại.
 */
export function normalizeGarmin(
  rawPayloads: readonly GarminRawPayloadRow[],
  options: NormalizeOptions = {},
): NormalizedGarminData {
  const rows = [...rawPayloads].sort(compareRows);
  const daily = new ContributionsByDate<DailyField>();
  const fitness = new ContributionsByDate<FitnessField>();
  const sleeps = new Map<string, NormalizedSleep>();
  // Theo thứ tự payload cũ trước; `mergeHrSamples` giữ mẫu đến sau cho mỗi `ts`.
  const hrCandidates: Array<HrSampleCandidate & { rawPayloadId: string }> = [];
  const activities = new Map<string, NormalizedActivity>();
  const activitySearchItems = new Map<string, { item: unknown; rawPayloadId: string }>();
  const activityDetailPayloads = new Map<string, { payload: unknown; rawPayloadId: string }>();
  const series = new Map<string, NormalizedDaySeries>();
  const bodies = new Map<string, NormalizedBodyMeasurement>();
  const cycles = new Map<string, NormalizedCycleDay>();

  const putSeries = (metricDate: string | null, kind: DaySeriesKind, rawPayloadId: string, points: NormalizedDaySeries["points"]) => {
    if (!metricDate || points.length === 0) return;
    series.set(`${metricDate}|${kind}`, { metricDate, kind, rawPayloadId, points });
  };

  for (const [index, row] of rows.entries()) {
    const p = row.payload;
    const superseded = (date: string | null) => WINDOW_ENDPOINTS.has(row.endpoint) && supersededLater(rows, index, date);
    const contribute = (date: string | null, fields: Partial<Record<DailyField, FieldValue>>) =>
      daily.add(date, { endpoint: row.endpoint, rawPayloadId: row.id, fields });

    const detailId = activityIdOfDetailEndpoint(row.endpoint);
    if (detailId) {
      if (asRecord(p)) activityDetailPayloads.set(detailId, { payload: p, rawPayloadId: row.id });
      continue;
    }

    switch (row.endpoint) {
      case "daily-summaries":
        for (const item of dailySummaryItems(p)) {
          const calendarDate = dateStr(pick(item, "calendarDate"));
          if (superseded(calendarDate)) continue;
          contribute(calendarDate, dailySummaryFields(item));
        }
        break;

      case "daily-stress":
        // Thời lượng của `stats/stress` tính bằng giây.
        for (const item of list(p)) {
          const calendarDate = dateStr(pick(item, "calendarDate"));
          if (superseded(calendarDate)) continue;
          const seconds = (key: string) => nonNegInt(pick(item, "values", key));
          contribute(calendarDate, {
            stressAvg: nonNegInt(pick(item, "values", "overallStressLevel")),
            stressRestSeconds: seconds("restStressDuration"),
            stressLowSeconds: seconds("lowStressDuration"),
            stressMediumSeconds: seconds("mediumStressDuration"),
            stressHighSeconds: seconds("highStressDuration"),
          });
        }
        break;

      case "body-battery":
        for (const item of list(p)) {
          const date = dateStr(pick(item, "date"));
          if (superseded(date)) continue;
          contribute(date, {
            bodyBatteryCharged: int(pick(item, "charged")),
            bodyBatteryDrained: int(pick(item, "drained")),
            bodyBatteryEvents: bodyBatteryEvents(pick(item, "bodyBatteryActivityEvent"), "durationInMilliseconds"),
          });
          const descriptors = pick(item, "bodyBatteryValueDescriptorDTOList");
          if (date) {
            putSeries(
              date,
              "body_battery",
              row.id,
              seriesPoints(
                date,
                list(item, "bodyBatteryValuesArray"),
                descriptorIndex(descriptors, "timestamp", 0),
                descriptorIndex(descriptors, "bodyBatteryLevel", 1),
                false,
              ),
            );
          }
        }
        break;

      case "heart-rate-daily": {
        const date = dateStr(pick(p, "calendarDate")) ?? row.windowStart;
        contribute(date, {
          restingHrBpm: int(pick(p, "restingHeartRate")),
          minHrBpm: int(pick(p, "minHeartRate")),
          maxHrBpm: int(pick(p, "maxHeartRate")),
          restingHr7dBpm: int(pick(p, "lastSevenDaysAvgRestingHeartRate")),
          abnormalHrThresholdBpm: int(pick(p, "abnormalHrThresholdValue")),
        });
        for (const sample of list(p, "heartRateValues")) {
          if (!Array.isArray(sample)) continue;
          const ts = parseGarminInstant(sample[0]);
          if (!ts) continue;
          hrCandidates.push({ ts, bpm: int(sample[1]), rawPayloadId: row.id });
        }
        putSeries(date, "hr_abnormal", row.id, seriesPoints(date, list(p, "abnormalHRValuesArray"), 0, 1, false));
        break;
      }

      case "hrv-daily": {
        // HRV đêm gắn vào ngày thức dậy của giấc ngủ chính (cùng cách tính `sleep_date`).
        const wake = parseGarminInstant(pick(p, "sleepEndTimestampGMT"));
        const date = wake ? vietnamDateOf(wake) : (dateStr(pick(p, "hrvSummary", "calendarDate")) ?? row.windowStart);
        const summary = (key: string) => num(pick(p, "hrvSummary", key));
        contribute(date, {
          hrvNightAvgMs: summary("lastNightAvg"),
          hrvNight5minHighMs: summary("lastNight5MinHigh"),
          hrvWeeklyAvgMs: summary("weeklyAvg"),
          hrvBaselineLowUpperMs: num(pick(p, "hrvSummary", "baseline", "lowUpper")),
          hrvBaselineBalancedLowMs: num(pick(p, "hrvSummary", "baseline", "balancedLow")),
          hrvBaselineBalancedUpperMs: num(pick(p, "hrvSummary", "baseline", "balancedUpper")),
          hrvStatus: str(pick(p, "hrvSummary", "status")),
        });
        const readings = list(p, "hrvReadings").map((r) => [pick(r, "readingTimeGMT"), pick(r, "hrvValue")]);
        putSeries(date, "hrv", row.id, seriesPoints(date, readings, 0, 1, false));
        break;
      }

      case "spo2-daily": {
        const date = dateStr(pick(p, "calendarDate")) ?? row.windowStart;
        contribute(date, {
          spo2AvgPct: nonNeg(pick(p, "averageSpO2")),
          spo2MinPct: nonNeg(pick(p, "lowestSpO2")),
          spo2LatestPct: nonNeg(pick(p, "latestSpO2")),
          spo2SleepAvgPct: nonNeg(pick(p, "avgSleepSpO2")),
          spo2Avg7dPct: nonNeg(pick(p, "lastSevenDaysAvgSpO2")),
        });
        const descriptors = pick(p, "spO2HourlyAveragesDescriptorList");
        putSeries(
          date,
          "spo2",
          row.id,
          seriesPoints(
            date,
            list(p, "spO2HourlyAverages"),
            descriptorIndex(descriptors, "timestamp", 0),
            descriptorIndex(descriptors, "spo2Level", 1),
            false,
          ),
        );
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
            unmeasurableSeconds: int(pick(p, "unmeasurableSleepSeconds")),
            avgHrBpm: nonNeg(pick(p, "avgHeartRate")),
            minRespirationBrpm: nonNeg(pick(p, "lowestRespirationValue")),
            maxRespirationBrpm: nonNeg(pick(p, "highestRespirationValue")),
            minSpo2Pct: nonNeg(pick(p, "lowestSpO2Value")),
            maxSpo2Pct: nonNeg(pick(p, "highestSpO2Value")),
            spo2AvgHrBpm: nonNeg(pick(p, "averageSpO2HRSleep")),
            avgStress: nonNeg(pick(p, "avgSleepStress")),
            deepPct: nonNeg(pick(p, "sleepScores", "deepPercentage", "value")),
            lightPct: nonNeg(pick(p, "sleepScores", "lightPercentage", "value")),
            remPct: nonNeg(pick(p, "sleepScores", "remPercentage", "value")),
          });
        }
        // Nhu cầu ngủ và nhịp sinh học có cả ở ngày không có giấc ngủ chính: lưu theo `calendarDate`.
        // Ngủ trưa của ngày không có giấc ngủ chính lưu ở `daily_metrics.nap_seconds`.
        contribute(dateStr(pick(p, "calendarDate")) ?? row.windowStart, {
          napSeconds: !hasMainSleep && nap !== null && nap >= 0 ? nap : null,
          sleepNeedBaselineMin: int(pick(p, "sleepNeed", "baseline")),
          sleepNeedActualMin: int(pick(p, "sleepNeed", "actual")),
          sleepNeedNextMin: int(pick(p, "nextSleepNeed", "actual")),
          bedtimeWindowStartMin: int(pick(p, "sleepNeed", "recommendedBedtimeStartMins")),
          bedtimeWindowEndMin: int(pick(p, "sleepNeed", "recommendedBedtimeEndMins")),
          circadianWindowStartMin: int(pick(p, "sleepAlignment", "optimalSleepWindowStartMins")),
          circadianWindowMidpointMin: int(pick(p, "sleepAlignment", "optimalSleepWindowMidpointMins")),
          circadianWindowEndMin: int(pick(p, "sleepAlignment", "optimalSleepWindowEndMins")),
          circadianLastMidpointMin: int(pick(p, "sleepAlignment", "lastSleepMidpointMins")),
          circadianStatus: str(pick(p, "sleepAlignment", "status")),
        });
        break;
      }

      case "sleep-summaries":
        // Chỉ lấy từng giấc ngủ trưa; mọi trường khác đã có ở `sleep-daily`. Ngày không có giấc ngủ chính thì
        // phần tử không có `calendarDate`, ngày nằm ở `dailyNapDTOS[].calendarDate` (spike 14/11/2026). Ngày
        // không còn giấc trưa ở payload kéo sau thì mất chuỗi của ngày đó.
        for (const item of list(p)) {
          const naps = list(item, "dailyNapDTOS");
          const calendarDate = first(dateStr(pick(item, "calendarDate")), ...naps.map((n) => dateStr(pick(n, "calendarDate"))));
          if (!calendarDate || superseded(calendarDate)) continue;
          const intervals = napIntervals(calendarDate, naps);
          if (intervals.length > 0) putSeries(calendarDate, "nap", row.id, intervals);
          else series.delete(`${calendarDate}|nap`);
        }
        break;

      case "activities-search": {
        for (const item of list(p)) {
          const sourceActivityId = activitySourceId(item);
          const startAt = activityStartAt(item);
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
          });
          activitySearchItems.set(sourceActivityId, { item, rawPayloadId: row.id });
        }
        break;
      }

      case "vo2max":
        for (const item of list(p)) {
          const date = first(dateStr(pick(item, "generic", "calendarDate")), dateStr(pick(item, "cycling", "calendarDate")));
          if (superseded(date)) continue;
          fitness.add(date, {
            endpoint: row.endpoint,
            rawPayloadId: row.id,
            fields: { vo2max: vo2maxOf(pick(item, "generic")), vo2maxCycling: vo2maxOf(pick(item, "cycling")) },
          });
        }
        break;

      case "fitness-age":
        // Trạng thái tại ngày cuối của lần kéo (ngày đã hỏi Garmin).
        fitness.add(row.windowEnd, {
          endpoint: row.endpoint,
          rawPayloadId: row.id,
          fields: {
            fitnessAge: nonNeg(pick(p, "fitnessAge")),
            fitnessAgePrevious: nonNeg(pick(p, "previousFitnessAge")),
            chronologicalAge: nonNegInt(pick(p, "chronologicalAge")),
            fitnessAgeBmi: nonNeg(pick(p, "components", "bmi", "value")),
            fitnessAgeRhrBpm: nonNegInt(pick(p, "components", "rhr", "value")),
            vigorousDaysAvg: nonNeg(pick(p, "components", "vigorousDaysAvg", "value")),
            vigorousMinutesAvg: nonNeg(pick(p, "components", "vigorousMinutesAvg", "value")),
          },
        });
        break;

      case "weight":
        for (const { date, item } of weightDays(p)) {
          if (!date || superseded(date)) continue;
          const measurement = bodyMeasurementOf(date, item, row.id);
          if (measurement) bodies.set(date, measurement);
          else bodies.delete(date);
        }
        break;

      case "menstrual-summary":
        // Payload chỉ quyết định các ngày trong cửa sổ của nó (đồng bộ và chuẩn hoá lại cho cùng kết quả).
        for (const day of cycleDaysOf(p, row.id)) {
          if (day.cycleDate >= row.windowStart && day.cycleDate <= row.windowEnd) cycles.set(day.cycleDate, day);
        }
        break;

      default:
        break;
    }
  }

  const range = options.range;
  const inDateRange = (d: string) => !range || (d >= range.from && d <= range.to);
  const bounds = range ? vietnamDayBounds(range) : null;
  const inInstantRange = (t: Date) => !bounds || (t >= bounds.start && t < bounds.end);
  const byDate = <T>(rows: Iterable<T>, key: (r: T) => string) =>
    [...rows].filter((r) => inDateRange(key(r))).sort((a, b) => cmp(key(a), key(b)));

  const dailyMetrics: NormalizedDailyMetric[] = [];
  for (const date of [...daily.byDate.keys()].sort()) {
    if (!inDateRange(date)) continue;
    const merged = mergeContributions(DAILY_RULE, daily.byDate.get(date)!);
    if (merged) dailyMetrics.push({ metricDate: date, rawPayloadId: merged.rawPayloadId, ...merged.values } as NormalizedDailyMetric);
  }
  const fitnessMetrics: NormalizedFitnessMetric[] = [];
  for (const date of [...fitness.byDate.keys()].sort()) {
    if (!inDateRange(date)) continue;
    const merged = mergeContributions(FITNESS_RULE, fitness.byDate.get(date)!);
    if (merged) fitnessMetrics.push({ metricDate: date, rawPayloadId: merged.rawPayloadId, ...merged.values } as NormalizedFitnessMetric);
  }

  const keptActivities = [...activities.values()]
    .filter((a) => inInstantRange(a.startAt))
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime() || cmp(a.sourceActivityId, b.sourceActivityId));

  return {
    dailyMetrics,
    sleeps: byDate(sleeps.values(), (s) => s.sleepDate),
    hrSamples: mergeHrSamples(hrCandidates)
      .filter((s) => inInstantRange(s.ts))
      .map((s) => ({ ts: s.ts, bpm: s.bpm, rawPayloadId: s.rawPayloadId })),
    activities: keptActivities,
    daySeries: [...series.values()]
      .filter((s) => inDateRange(s.metricDate))
      .sort((a, b) => cmp(a.metricDate, b.metricDate) || cmp(a.kind, b.kind)),
    // Chi tiết chỉ cho buổi tập còn trong kết quả (buổi bị xoá khỏi nguồn mất cả chi tiết).
    activityDetails: keptActivities.map((a) =>
      buildActivityDetail({
        sourceActivityId: a.sourceActivityId,
        startAt: a.startAt,
        search: activitySearchItems.get(a.sourceActivityId)!,
        detail: activityDetailPayloads.get(a.sourceActivityId) ?? null,
      }),
    ),
    fitnessMetrics,
    bodyMeasurements: byDate(bodies.values(), (b) => b.measureDate),
    cycleDays: byDate(cycles.values(), (c) => c.cycleDate),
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
  /** Cách Garmin chia vùng (`trainingMethod`), nhãn thô. */
  trainingMethod: string | null;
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
    trainingMethod: str(set.trainingMethod),
  };
}
