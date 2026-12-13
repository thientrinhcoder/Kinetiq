import type { RecommendInput } from "@kinetiq/scoring";
import type { DailyMetricRow } from "./metric-tiles.js";
import { shiftDate } from "./today-date.js";

/** Thứ Hai đầu tuần chứa `date` (tuần Thứ Hai–Chủ nhật); `date` đã kiểm dạng `YYYY-MM-DD`. */
export function mondayOf(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
  return shiftDate(date, -((weekday + 6) % 7));
}

/**
 * Phút cường độ tuần Garmin chứa `date`, tính tới hết `date`: Σ (phút vừa + 2 × phút mạnh) từ thứ Hai, theo quy ước
 * Garmin (phút mạnh tính gấp đôi); mục tiêu là `intensityMinutes.goal` của chính `date`. Trả `null` khi `date`
 * chưa có mục tiêu hoặc có ngày trong tuần chưa có số phút (chưa đồng bộ): cộng 0 cho ngày đó sẽ báo thiếu quá tay.
 */
export function buildIntensityWeek(date: string, metrics: readonly DailyMetricRow[]): RecommendInput["intensityWeek"] {
  const byDate = new Map(metrics.map((m) => [m.date, m]));
  const goalMin = byDate.get(date)?.intensityMinutesGoal ?? null;
  if (goalMin === null || goalMin <= 0) return null;
  const weekStart = mondayOf(date);
  let doneMin = 0;
  for (let day = weekStart; day <= date; day = shiftDate(day, 1)) {
    const row = byDate.get(day);
    const moderate = row?.intensityMinutesModerate ?? null;
    const vigorous = row?.intensityMinutesVigorous ?? null;
    if (moderate === null || vigorous === null) return null;
    doneMin += moderate + 2 * vigorous;
  }
  return { weekStart, goalMin, doneMin };
}
