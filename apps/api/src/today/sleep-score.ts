import { garminSleepBandOf, type GarminSleepScore } from "@kinetiq/contracts";

/**
 * Khối `sleepScore` của màn Hôm nay: Sleep Score của Garmin (`sleeps.vendor_score`) cho đêm thuộc
 * ngày `date`. Không có dòng ngủ, hoặc Garmin không trả điểm (null, ngoài 0–100, không hữu hạn) thì
 * `value` và `band` là `null`; điểm hợp lệ được làm tròn rồi xếp dải theo ngưỡng qualifier Garmin.
 */
export function buildSleepScore(vendorScore: number | null | undefined): GarminSleepScore {
  if (typeof vendorScore !== "number" || !Number.isFinite(vendorScore) || vendorScore < 0 || vendorScore > 100) {
    return { value: null, band: null, source: "garmin" };
  }
  const value = Math.round(vendorScore);
  return { value, band: garminSleepBandOf(value), source: "garmin" };
}
