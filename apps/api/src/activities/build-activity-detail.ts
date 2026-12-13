import {
  ACTIVITY_SPLIT_TOTAL_TYPES,
  ActivityDetailSchema,
  ActivitySplitSummarySchema,
  BestSplitSchema,
  DEFAULT_TIMEZONE,
  StrengthSetSchema,
  buildScreenMetrics,
  type ActivityDetail,
  type ActivitySplitSummary,
  type BestSplit,
  type MetricCode,
  type MetricInput,
  type StrengthSet,
  type ZoneTime,
} from "@kinetiq/contracts";
import { activities, activityDetails, sleeps, type UserTransaction } from "@kinetiq/db";
import { and, eq, sql } from "drizzle-orm";
import { scoreDayFromStoredRows } from "../scores/score-day.js";
import { readScoreRows } from "../today/today-reads.js";
import { shiftDate } from "../today/today-date.js";
import { applyNeverSeen, codesOf, num, readEverSeen, valuesFromRow, type ColumnMetric } from "../metrics/metric-columns.js";
import { round1 } from "../metrics/screen-helpers.js";

/*
 * Chi tiết một hoạt động (`GET /api/activities/:id`) của chính người gọi. Không có toạ độ, địa danh hay
 * đường chạy (`route` luôn `unsupported`); dòng tổng `INTERVAL_ACTIVE` của `splitSummaries` bị bỏ.
 */

type ActivityRow = typeof activities.$inferSelect;
type DetailRow = typeof activityDetails.$inferSelect;

const ACTIVITY_COLUMNS: ReadonlyArray<ColumnMetric<ActivityRow>> = [
  { code: "workout.duration", column: "durationSeconds", secToMin: true },
  { code: "workout.distance", column: "distanceM" },
  { code: "workout.hr_avg", column: "avgHrBpm" },
  { code: "workout.hr_max", column: "maxHrBpm" },
];

const DETAIL_COLUMNS: ReadonlyArray<ColumnMetric<DetailRow>> = [
  { code: "workout.moving", column: "movingSeconds", secToMin: true },
  { code: "workout.elapsed", column: "elapsedSeconds", secToMin: true },
  { code: "workout.speed_avg", column: "speedAvgMps" },
  { code: "workout.speed_max", column: "speedMaxMps" },
  { code: "workout.gap", column: "gapMps" },
  { code: "workout.hr_min", column: "hrMinBpm" },
  { code: "workout.power_avg", column: "powerAvgW" },
  { code: "workout.power_max", column: "powerMaxW" },
  { code: "workout.power_norm", column: "powerNormW" },
  { code: "workout.cadence_avg", column: "cadenceAvgSpm" },
  { code: "workout.cadence_max", column: "cadenceMaxSpm" },
  { code: "workout.running_dynamics.ground_contact", column: "groundContactMs" },
  { code: "workout.running_dynamics.vertical_oscillation", column: "verticalOscillationCm" },
  { code: "workout.running_dynamics.vertical_ratio", column: "verticalRatioPct" },
  { code: "workout.running_dynamics.stride_length", column: "strideLengthCm" },
  { code: "workout.elevation_gain", column: "elevationGainM" },
  { code: "workout.elevation_loss", column: "elevationLossM" },
  { code: "workout.elevation_min", column: "elevationMinM" },
  { code: "workout.elevation_max", column: "elevationMaxM" },
  { code: "workout.te_aerobic", column: "teAerobic" },
  { code: "workout.te_anaerobic", column: "teAnaerobic" },
  { code: "workout.te_label", column: "teLabel", text: true },
  { code: "workout.vendor_load", column: "vendorLoad" },
  { code: "workout.kcal", column: "kcal" },
  { code: "workout.kcal_bmr", column: "kcalBmr" },
  { code: "workout.intensity_min.moderate", column: "intensityMinutesModerate" },
  { code: "workout.intensity_min.vigorous", column: "intensityMinutesVigorous" },
  { code: "workout.body_battery_delta", column: "bodyBatteryDelta" },
  { code: "workout.water_loss_est", column: "waterLossMl" },
  { code: "workout.stamina_begin", column: "staminaBeginPct" },
  { code: "workout.stamina_end", column: "staminaEndPct" },
  { code: "workout.stamina_min", column: "staminaMinPct" },
  { code: "workout.impact_load", column: "impactLoad" },
  { code: "workout.temp_avg", column: "tempAvgC" },
  { code: "workout.temp_min", column: "tempMinC" },
  { code: "workout.temp_max", column: "tempMaxC" },
  { code: "workout.recovery_hr", column: "recoveryHrBpm" },
  // `directWorkoutRpe` thô 10–100 → thang 1–10 theo danh mục.
  { code: "workout.rpe", column: "rpe", map: (v) => v / 10 },
  { code: "workout.feel", column: "feel" },
  { code: "workout.compliance", column: "compliancePct" },
];

const VN_OFFSET_MS = 7 * 3_600_000;
const DEFAULT_DAY_START_MIN = 4 * 60;

/**
 * Ngày sinh lý chứa giờ bắt đầu (Spec §2.1): ngày lịch giờ Việt Nam của `startAt`, lùi một ngày khi buổi
 * bắt đầu trước lúc thức dậy sau giấc ngủ chính của ngày đó (không có giấc ngủ chính thì trước 04:00).
 */
export function physiologicalDate(startAt: Date, mainSleepEnd: Date | null): string {
  const calendar = new Date(startAt.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
  const boundary = mainSleepEnd ?? new Date(Date.parse(`${calendar}T00:00:00Z`) - VN_OFFSET_MS + DEFAULT_DAY_START_MIN * 60_000);
  return startAt < boundary ? shiftDate(calendar, -1) : calendar;
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const field = (item: unknown, key: string): unknown => (item !== null && typeof item === "object" ? (item as Record<string, unknown>)[key] : undefined);
const optional = (v: unknown): number | null => (finite(v) ? v : null);
/** Số thô của Garmin làm tròn `digits` chữ số (tốc độ 2, quãng đường và nhịp bước 1); vắng là `null`. */
const rounded = (v: unknown, digits: number): number | null => (finite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : null);

/**
 * `splitSummaries` thô của Garmin → tổng theo loại đoạn. Bỏ dòng tổng `INTERVAL_ACTIVE`, dòng thiếu
 * `noOfSplits` hay thời lượng, dòng không qua schema; mỗi `splitType` giữ dòng đầu.
 */
export function splitSummariesFrom(raw: unknown): ActivitySplitSummary[] {
  if (!Array.isArray(raw)) return [];
  const out: ActivitySplitSummary[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const splitType = field(item, "splitType");
    if (typeof splitType !== "string" || (ACTIVITY_SPLIT_TOTAL_TYPES as readonly string[]).includes(splitType) || seen.has(splitType)) continue;
    const duration = optional(field(item, "duration"));
    const moving = optional(field(item, "movingDuration"));
    const parsed = ActivitySplitSummarySchema.safeParse({
      splitType,
      noOfSplits: field(item, "noOfSplits"),
      durationMin: duration === null ? null : round1(duration / 60),
      movingMin: moving === null ? null : round1(moving / 60),
      distanceM: rounded(field(item, "distance"), 1),
      avgSpeedMps: rounded(field(item, "averageSpeed"), 2),
      maxSpeedMps: rounded(field(item, "maxSpeed"), 2),
      avgHr: optional(field(item, "averageHR")),
      maxHr: optional(field(item, "maxHR")),
      avgPowerW: optional(field(item, "averagePower")),
      avgCadence: rounded(field(item, "averageRunCadence"), 1),
      elevationGainM: rounded(field(item, "elevationGain"), 1),
      elevationLossM: rounded(field(item, "elevationLoss"), 1),
      kcal: optional(field(item, "calories")),
    });
    if (!parsed.success) continue;
    seen.add(splitType);
    out.push(parsed.data);
  }
  return out;
}

/** Năm vùng (giây → phút); `null` khi cả năm vùng đều vắng. */
export function zonesFrom(seconds: ReadonlyArray<number | null>): ZoneTime[] | null {
  if (seconds.every((s) => s === null || !Number.isFinite(s))) return null;
  return seconds.map((s, i) => ({ zone: i + 1, minutes: s !== null && Number.isFinite(s) && s > 0 ? round1(s / 60) : 0 }));
}

const validList = <T>(rows: unknown, schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }): T[] =>
  Array.isArray(rows) ? rows.flatMap((row) => {
    const parsed = schema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  }) : [];

/**
 * `splitSummaries` thô của buổi tập, cùng thứ tự ưu tiên với bộ chuẩn hoá: bản `activity-detail` gắn với
 * dòng chi tiết khi có danh sách khác rỗng, không thì phần tử cùng `activityId` của bản `activities-search`
 * mới nhất. Không có bản thô nào thì `null` (danh sách đoạn rỗng).
 */
async function readRawSplits(tx: UserTransaction, userId: string, rawPayloadId: string | null, activityId: string): Promise<unknown> {
  const result = await tx.execute<{ splits: unknown }>(sql`
    select coalesce(
      (select p.payload -> 'splitSummaries' from raw_payloads p
        where p.user_id = ${userId} and p.id = ${rawPayloadId} and jsonb_typeof(p.payload) = 'object'
          and jsonb_typeof(p.payload -> 'splitSummaries') = 'array' and jsonb_array_length(p.payload -> 'splitSummaries') > 0),
      (select e -> 'splitSummaries' from raw_payloads p, jsonb_array_elements(p.payload) e
        where p.user_id = ${userId} and p.endpoint = 'activities-search' and jsonb_typeof(p.payload) = 'array'
          and e ->> 'activityId' = ${activityId}
        order by p.fetched_at desc limit 1)
    ) as splits`);
  return result.rows[0]?.splits ?? null;
}

/** Strain và tải cơ bắp của buổi tập từ điểm Strain đã lưu của ngày sinh lý. */
async function readActivityStrain(tx: UserTransaction, userId: string, date: string, activityId: string) {
  const day = scoreDayFromStoredRows(date, await readScoreRows(tx, userId, date), 0);
  const hit = day.strain.activities.find((a) => a.activityId === activityId);
  return hit ? { strain: hit.strain, muscularLoadKg: hit.muscularLoadKg } : null;
}

/**
 * Chi tiết hoạt động `activityId` (mã Garmin) của `userId`; `null` khi không tồn tại hoặc không thuộc
 * người dùng (RLS và điều kiện `user_id` cùng chặn). Kết quả được kiểm bằng `ActivityDetailSchema`.
 */
export async function buildActivityDetail(tx: UserTransaction, userId: string, activityId: string): Promise<ActivityDetail | null> {
  const [found] = await tx
    .select({ activity: activities, detail: activityDetails })
    .from(activities)
    .leftJoin(
      activityDetails,
      and(
        eq(activityDetails.userId, activities.userId),
        eq(activityDetails.source, activities.source),
        eq(activityDetails.sourceActivityId, activities.sourceActivityId),
      ),
    )
    .where(and(eq(activities.userId, userId), eq(activities.sourceActivityId, activityId)))
    .limit(1);
  if (!found) return null;
  const { activity, detail } = found;

  const calendar = new Date(activity.startAt.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
  const [mainSleep] = await tx
    .select({ end: sleeps.sleepEnd })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), eq(sleeps.sleepDate, calendar)))
    .limit(1);
  const date = physiologicalDate(activity.startAt, mainSleep?.end ?? null);
  const strain = await readActivityStrain(tx, userId, date, activityId);

  const values: Partial<Record<MetricCode, MetricInput>> = {
    "workout.strain": num("workout.strain", strain?.strain),
    "workout.muscular_load": num("workout.muscular_load", strain?.muscularLoadKg),
    ...valuesFromRow(activity, ACTIVITY_COLUMNS),
    ...valuesFromRow(detail, DETAIL_COLUMNS),
  };
  const seen = new Set([
    ...(await readEverSeen(tx, activities, userId, ACTIVITY_COLUMNS)),
    ...(await readEverSeen(tx, activityDetails, userId, DETAIL_COLUMNS)),
  ]);

  const rawSplits = await readRawSplits(tx, userId, detail?.rawPayloadId ?? null, activityId);
  return ActivityDetailSchema.parse({
    activityId: activity.sourceActivityId,
    type: activity.activityType,
    name: activity.name && activity.name.trim().length > 0 ? activity.name : null,
    startAt: activity.startAt.toISOString(),
    date,
    timezone: DEFAULT_TIMEZONE,
    isPr: detail?.isPr === true,
    metrics: buildScreenMetrics("activity", applyNeverSeen(values, codesOf(ACTIVITY_COLUMNS, DETAIL_COLUMNS), seen, true)),
    splitSummaries: splitSummariesFrom(rawSplits),
    hrZones: zonesFrom([activity.hrZone1Seconds, activity.hrZone2Seconds, activity.hrZone3Seconds, activity.hrZone4Seconds, activity.hrZone5Seconds]),
    powerZones: detail
      ? zonesFrom([detail.powerZone1Seconds, detail.powerZone2Seconds, detail.powerZone3Seconds, detail.powerZone4Seconds, detail.powerZone5Seconds])
      : null,
    bestSplits: validList<BestSplit>(detail?.bestSplits, BestSplitSchema),
    strengthSets: validList<StrengthSet>(detail?.strengthSets, StrengthSetSchema),
    // Gói Personal chưa kéo giáo án (`activity-workouts`); danh sách bước luôn rỗng ở bản này.
    planSteps: [],
    route: { status: "unsupported" },
  });
}
