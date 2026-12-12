import {
  StrainScreenResponseSchema,
  StressScreenResponseSchema,
  buildScreenMetrics,
  buildScreenSeries,
  type BodyBatteryEvent,
  type EnergyDay,
  type MetricCode,
  type MetricInput,
  type StrainScreenResponse,
  type StressDay,
  type StressScreenResponse,
  type ZoneTime,
} from "@kinetiq/contracts";
import { dailyMetrics, type BodyBatteryEventRow, type UserTransaction } from "@kinetiq/db";
import { pickTodayActivities } from "../today/today-activities.js";
import { readDayActivities } from "../today/today-reads.js";
import { DAILY_COLUMNS, applyNeverSeen, codesOf, num, readEverSeen, valuesFromRow } from "./metric-columns.js";
import { readDerivedDays } from "./derived-days.js";
import { readActivityZones, readDailyRow, readDaySeries, readHrSeries } from "./screen-reads.js";
import { epochSeries, forScreen, readSeriesKindsSeen, round1, seriesInput } from "./screen-helpers.js";
import { hasChronicHistory, screenHeader, type ScreenContext } from "./screen-context.js";

/** Tổng phút theo năm vùng nhịp tim của các buổi; `null` khi không buổi nào có giây theo vùng. */
export function sumZones(rows: ReadonlyArray<Record<"z1" | "z2" | "z3" | "z4" | "z5", number | null>>): ZoneTime[] | null {
  const keys = ["z1", "z2", "z3", "z4", "z5"] as const;
  let any = false;
  const minutes = keys.map((key) =>
    rows.reduce((sum, row) => {
      const v = row[key];
      if (v === null || !Number.isFinite(v) || v < 0) return sum;
      any = true;
      return sum + v / 60;
    }, 0),
  );
  return any ? minutes.map((m, i) => ({ zone: i + 1, minutes: round1(m) })) : null;
}

/**
 * Màn Strain của ngày D: Strain ngày và từng buổi, Strain mục tiêu, tải 7 ngày; tải 28 ngày và tỷ lệ 7/28
 * chỉ khi người dùng đã có đủ 28 ngày dữ liệu (Spec §7), không thì `no_data`. Chuỗi nhịp tim ngày lịch D.
 */
export async function buildStrainScreen(tx: UserTransaction, ctx: ScreenContext): Promise<StrainScreenResponse> {
  const { userId, date, scoreDay } = ctx;
  const strain = scoreDay.strain;
  const daily = forScreen(DAILY_COLUMNS, "strain");
  const day = await readDailyRow(tx, userId, date);
  const chronic = hasChronicHistory(ctx.firstDataDate, date);

  const values: Partial<Record<MetricCode, MetricInput>> = {
    "strain.day": num("strain.day", strain.value),
    "strain.target": strain.target ? { range: { low: round1(strain.target.min), high: round1(strain.target.max) } } : null,
    "load.acute": num("load.acute", strain.load?.acute),
    "load.chronic": chronic ? num("load.chronic", strain.load?.chronic) : null,
    "load.acwr": chronic ? num("load.acwr", strain.load?.acwr) : null,
    ...valuesFromRow(day, daily),
  };
  const seen = await readEverSeen(tx, dailyMetrics, userId, daily);

  const rows = strain.value === null ? await readDayActivities(tx, userId, date) : [];
  const activities = pickTodayActivities(strain, rows);
  const zones = await readActivityZones(tx, userId, activities.map((a) => a.activityId));
  const hr = await readHrSeries(tx, userId, date);

  return StrainScreenResponseSchema.parse({
    ...screenHeader("strain", ctx),
    metrics: buildScreenMetrics("strain", applyNeverSeen(values, codesOf(daily), seen, ctx.hasAnyData)),
    series: buildScreenSeries("strain", { "hr.series": hr.length > 0 ? epochSeries(hr, date) : null }),
    activities,
    hrZones: sumZones(zones),
  });
}

/** Sự kiện Body Battery đã lưu → hợp đồng; mục thiếu giờ, thời lượng hay mức thay đổi bị bỏ, sắp theo giờ. */
export function bodyBatteryEvents(rows: readonly BodyBatteryEventRow[] | null): BodyBatteryEvent[] {
  const out: BodyBatteryEvent[] = [];
  for (const row of rows ?? []) {
    const startMs = typeof row.startAt === "string" ? Date.parse(row.startAt) : NaN;
    if (typeof row.type !== "string" || row.type.length === 0 || !Number.isFinite(startMs)) continue;
    if (row.durationSec === null || !Number.isFinite(row.durationSec) || row.durationSec < 0) continue;
    if (row.impact === null || !Number.isFinite(row.impact)) continue;
    out.push({ type: row.type, startAt: new Date(startMs).toISOString(), durationMin: round1(row.durationSec / 60), impact: Math.round(row.impact) });
  }
  return out.sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
}

/** Mã tự tính của màn Stress lấy từ chính `StressDay`, `EnergyDay` đã lưu (cùng nguồn với chi tiết), làm tròn theo danh mục. */
function derivedValues(stress: StressDay | null, energy: EnergyDay | null): Partial<Record<MetricCode, MetricInput>> {
  return {
    "stress.self_avg": num("stress.self_avg", stress?.avg),
    "stress.self_max": num("stress.self_max", stress?.max),
    "stress.self_sleep_avg": num("stress.self_sleep_avg", stress?.sleepAvg),
    "stress.self_duration.rest": num("stress.self_duration.rest", stress?.durations.rest),
    "stress.self_duration.low": num("stress.self_duration.low", stress?.durations.low),
    "stress.self_duration.medium": num("stress.self_duration.medium", stress?.durations.medium),
    "stress.self_duration.high": num("stress.self_duration.high", stress?.durations.high),
    "stress.self_duration.activity": num("stress.self_duration.activity", stress?.durations.activity),
    "stress.self_duration.unmeasured": num("stress.self_duration.unmeasured", stress?.durations.unmeasured),
    "stress.self_coverage": num("stress.self_coverage", stress?.coveragePct),
    "energy.self_wake": num("energy.self_wake", energy?.atWake),
    "energy.self_bed": num("energy.self_bed", energy?.atBed),
    "energy.self_min": num("energy.self_min", energy?.min),
    "energy.self_charged": num("energy.self_charged", energy?.charged),
    "energy.self_drained": num("energy.self_drained", energy?.drained),
  };
}

/** Màn Stress và năng lượng của ngày D: số Garmin, Body Battery; Căng thẳng, Năng lượng tự tính khi đã lưu. */
export async function buildStressScreen(tx: UserTransaction, ctx: ScreenContext): Promise<StressScreenResponse> {
  const { userId, date } = ctx;
  const daily = forScreen(DAILY_COLUMNS, "stress");
  const day = await readDailyRow(tx, userId, date);
  const series = await readDaySeries(tx, userId, date, ["body_battery"]);
  const kindsSeen = await readSeriesKindsSeen(tx, userId);
  const derived = (await readDerivedDays(tx, userId, date, date)).get(date);
  const stressDay = derived?.stress ?? null;
  const energyDay = derived?.energy ?? null;

  const values = { ...valuesFromRow(day, daily), ...derivedValues(stressDay, energyDay) };
  const seen = await readEverSeen(tx, dailyMetrics, userId, daily);
  return StressScreenResponseSchema.parse({
    ...screenHeader("stress", ctx),
    metrics: buildScreenMetrics("stress", applyNeverSeen(values, codesOf(daily), seen, ctx.hasAnyData)),
    series: buildScreenSeries("stress", {
      "energy.vendor_series": seriesInput(series.get("body_battery"), date, "body_battery", kindsSeen, ctx.hasAnyData),
    }),
    stressDay,
    energyDay,
    bodyBatteryEvents: bodyBatteryEvents(day?.bodyBatteryEvents ?? null),
  });
}
