import { energyBandOf, type Energy } from "@kinetiq/contracts";
import { todayInVietnam } from "./today-date.js";

/** Ba cột Body Battery của `daily_metrics` cho ngày xem; `null` khi thiết bị không đo. */
export interface BodyBatteryRow {
  latest: number | null;
  max: number | null;
  min: number | null;
}

function clampPercent(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Khối `energy` của màn Hôm nay (giai đoạn đầu: Body Battery của Garmin). Không có mức hiện tại thì
 * mọi số và `asOf` là `null`. `asOf` là lần đồng bộ gần nhất (`updatedAt`); `final` khi ngày xem đã
 * qua theo giờ Việt Nam, lúc đó số là mức cuối ngày.
 */
export function buildEnergy(
  date: string,
  row: BodyBatteryRow | undefined,
  updatedAt: Date | null,
  now: Date = new Date(),
): Energy {
  const value = clampPercent(row?.latest);
  const final = date < todayInVietnam(now);
  if (value === null) {
    return { value: null, max: null, min: null, band: null, source: "garmin", asOf: null, final };
  }
  return {
    value,
    max: clampPercent(row?.max),
    min: clampPercent(row?.min),
    band: energyBandOf(value),
    source: "garmin",
    asOf: updatedAt === null ? null : updatedAt.toISOString(),
    final,
  };
}
