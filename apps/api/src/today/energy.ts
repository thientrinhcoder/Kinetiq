import { energyBandOf, type Energy } from "@kinetiq/contracts";
import { vietnamDayBounds } from "@kinetiq/sources";

/**
 * Ba cột Body Battery của `daily_metrics` cho ngày xem (`null` khi thiết bị không đo) và thời điểm dữ
 * liệu của chính dòng đó: `fetched_at` của bản thô nguồn, dự phòng `updated_at` của dòng.
 */
export interface BodyBatteryRow {
  latest: number | null;
  max: number | null;
  min: number | null;
  fetchedAt: Date | null;
}

function clampPercent(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(100, Math.max(0, Math.round(value)));
}

/**
 * Khối `energy` của màn Hôm nay (giai đoạn đầu: Body Battery của Garmin). Không có mức hiện tại thì
 * mọi số và `asOf` là `null`. `asOf` là thời điểm dữ liệu của chính dòng ngày `date`; `final` khi dữ
 * liệu được lấy từ lúc ngày đó đã đóng (từ 00:00 ngày kế tiếp giờ Việt Nam), tức số là mức cuối ngày.
 */
export function buildEnergy(date: string, row: BodyBatteryRow | undefined): Energy {
  const fetchedAt = row?.fetchedAt ?? null;
  const final = fetchedAt !== null && fetchedAt.getTime() >= vietnamDayBounds({ from: date, to: date }).end.getTime();
  const value = clampPercent(row?.latest);
  if (value === null) {
    return { value: null, max: null, min: null, band: null, source: "garmin", asOf: null, final };
  }
  return {
    value,
    max: clampPercent(row?.max),
    min: clampPercent(row?.min),
    band: energyBandOf(value),
    source: "garmin",
    asOf: fetchedAt === null ? null : fetchedAt.toISOString(),
    final,
  };
}
