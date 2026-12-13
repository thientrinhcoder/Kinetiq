import {
  BodyScreenResponseSchema,
  FitnessScreenResponseSchema,
  buildScreenMetrics,
  buildScreenSeries,
  type BodyScreenResponse,
  type FitnessScreenResponse,
  type MetricCode,
  type MetricInput,
} from "@kinetiq/contracts";
import { bodyMeasurements, cycleDays, dailyMetrics, fitnessMetrics, sourceHrProfiles, type UserTransaction } from "@kinetiq/db";
import {
  BODY_COLUMNS,
  CYCLE_COLUMNS,
  DAILY_COLUMNS,
  FITNESS_COLUMNS,
  HR_PROFILE_COLUMNS,
  applyNeverSeen,
  codesOf,
  readEverSeen,
  valuesFromRow,
} from "./metric-columns.js";
import { readCycleRow, readDailyRow, readHrProfile, readLatestBody, readLatestFitness } from "./screen-reads.js";
import { forScreen } from "./screen-helpers.js";
import { screenHeader, type ScreenContext } from "./screen-context.js";

type HrProfileRow = typeof sourceHrProfiles.$inferSelect;
type FitnessRow = typeof fitnessMetrics.$inferSelect;

/** Năm mốc vùng nhịp tim khi đủ cả năm và tăng ngặt; không thì `null`. */
export function zoneFloors(profile: HrProfileRow | null): number[] | null {
  if (!profile) return null;
  const floors = [profile.zone1FloorBpm, profile.zone2FloorBpm, profile.zone3FloorBpm, profile.zone4FloorBpm, profile.zone5FloorBpm];
  if (floors.some((f) => f === null || !Number.isInteger(f) || f <= 0)) return null;
  const list = floors as number[];
  return list.every((f, i) => i === 0 || list[i - 1]! < f) ? list : null;
}

const nonNeg = (v: number | null): number | null => (v !== null && Number.isFinite(v) && v >= 0 ? v : null);
const positive = (v: number | null): number | null => (v !== null && Number.isFinite(v) && v > 0 ? v : null);

/** Thành phần tuổi thể lực của lần đo gần nhất; không có lần đo nào thì `null`. */
export function fitnessAgeComponents(row: FitnessRow | null) {
  if (!row) return null;
  const rhr = positive(row.fitnessAgeRhrBpm);
  return {
    bmi: positive(row.fitnessAgeBmi),
    restingHr: rhr === null ? null : Math.round(rhr),
    vigorousDaysAvg: nonNeg(row.vigorousDaysAvg),
    vigorousMinutesAvg: nonNeg(row.vigorousMinutesAvg),
  };
}

/** Màn Thể lực của ngày D: VO2 max và tuổi thể lực mới nhất không sau D, vùng nhịp tim của Garmin. */
export async function buildFitnessScreen(tx: UserTransaction, ctx: ScreenContext): Promise<FitnessScreenResponse> {
  const { userId, date } = ctx;
  const { vo2, age } = await readLatestFitness(tx, userId, date);
  const profile = await readHrProfile(tx, userId);
  const values: Partial<Record<MetricCode, MetricInput>> = {
    ...valuesFromRow(vo2, FITNESS_COLUMNS.filter((c) => c.code === "fitness.vo2max")),
    ...valuesFromRow(age, FITNESS_COLUMNS.filter((c) => c.code === "fitness.vendor_age")),
    ...valuesFromRow(profile, HR_PROFILE_COLUMNS),
  };
  const seen = new Set([
    ...(await readEverSeen(tx, fitnessMetrics, userId, FITNESS_COLUMNS)),
    ...(await readEverSeen(tx, sourceHrProfiles, userId, HR_PROFILE_COLUMNS)),
  ]);
  return FitnessScreenResponseSchema.parse({
    ...screenHeader("fitness", ctx),
    metrics: buildScreenMetrics("fitness", applyNeverSeen(values, codesOf(FITNESS_COLUMNS, HR_PROFILE_COLUMNS), seen, ctx.hasAnyData)),
    series: buildScreenSeries("fitness", {}),
    hrZoneFloors: zoneFloors(profile),
    fitnessAgeComponents: fitnessAgeComponents(age),
  });
}

/** Màn Sinh hoạt và cơ thể của ngày D: bước, tầng, calo, nước của D; lần cân gần nhất không sau D; giai đoạn chu kỳ. */
export async function buildBodyScreen(tx: UserTransaction, ctx: ScreenContext): Promise<BodyScreenResponse> {
  const { userId, date } = ctx;
  const daily = forScreen(DAILY_COLUMNS, "body");
  const day = await readDailyRow(tx, userId, date);
  const body = await readLatestBody(tx, userId, date);
  const cycle = await readCycleRow(tx, userId, date);
  const values = { ...valuesFromRow(day, daily), ...valuesFromRow(body, BODY_COLUMNS), ...valuesFromRow(cycle, CYCLE_COLUMNS) };
  const seen = new Set([
    ...(await readEverSeen(tx, dailyMetrics, userId, daily)),
    ...(await readEverSeen(tx, bodyMeasurements, userId, BODY_COLUMNS)),
    ...(await readEverSeen(tx, cycleDays, userId, CYCLE_COLUMNS)),
  ]);
  return BodyScreenResponseSchema.parse({
    ...screenHeader("body", ctx),
    metrics: buildScreenMetrics("body", applyNeverSeen(values, codesOf(daily, BODY_COLUMNS, CYCLE_COLUMNS), seen, ctx.hasAnyData)),
    series: buildScreenSeries("body", {}),
  });
}
