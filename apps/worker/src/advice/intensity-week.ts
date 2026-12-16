import { EMPTY_HR_ZONES, sumHrZones, type RecommendInput } from "@kinetiq/scoring";
import type { ActivityZoneRow } from "./day-reads.js";
import { shiftDate } from "./day-dates.js";

/** Thứ Hai đầu tuần chứa `date` (tuần Thứ Hai–Chủ nhật); `date` đã kiểm dạng `YYYY-MM-DD`. */
export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
  return shiftDate(date, -((weekday + 6) % 7));
}

/**
 * Phút cường độ tuần Thứ Hai–Chủ nhật chứa `date`, tính tới hết `date`: `doneMin` = round(Σ giây vùng 2–5 / 60) của các
 * buổi tập bắt đầu từ Thứ Hai tới `date` (giờ Việt Nam), mỗi phút tính một lần; `zones` là phút từng vùng của cùng các
 * buổi. Buổi không có số vùng tim bị bỏ qua; tuần chưa có buổi nào thì 0 phút. `goalMin` là mục tiêu trong hồ sơ (chưa
 * đặt thì 150). Ném `RangeError` khi `goalMin` không phải số nguyên dương.
 */
export function buildIntensityWeek(
  date: string,
  goalMin: number,
  activities: readonly Pick<ActivityZoneRow, "date" | "zoneSeconds">[],
): NonNullable<RecommendInput["intensityWeek"]> {
  if (!(Number.isInteger(goalMin) && goalMin > 0)) throw new RangeError(`Mục tiêu phút cường độ phải là số nguyên dương, nhận ${goalMin}.`);
  const weekStart = mondayOf(date);
  const totals = sumHrZones(activities.filter((a) => a.date >= weekStart && a.date <= date).map((a) => a.zoneSeconds));
  return { weekStart, goalMin, doneMin: totals?.intensityMin ?? 0, zones: totals?.zones ?? { ...EMPTY_HR_ZONES } };
}
