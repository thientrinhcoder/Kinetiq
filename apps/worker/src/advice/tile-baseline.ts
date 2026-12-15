// Nền của các ô chỉ số trên màn Hôm nay: trung bình 28 ngày trước ngày xem. Dùng chung cho chênh lệch của ô (API) và
// chip "Nền HRV", "Nền nhịp nghỉ" của lời khuyên (worker), để một màn chỉ có một mức nền cho mỗi chỉ số.
import { BASELINE_DAYS_REQUIRED } from "@kinetiq/contracts";
import { shiftDate } from "./day-dates.js";
import { DATA_WINDOW_DAYS } from "./score-day.js";

/**
 * Trung bình các giá trị có thật của 28 ngày trước `date` (không gồm `date`); `null` khi có dưới 14 ngày
 * có giá trị. `series` là giá trị theo ngày.
 */
export function baselineMean(date: string, series: ReadonlyMap<string, number | null>): number | null {
  const from = shiftDate(date, -DATA_WINDOW_DAYS);
  let sum = 0;
  let count = 0;
  for (const [day, value] of series) {
    if (day < from || day >= date || value === null) continue;
    sum += value;
    count += 1;
  }
  return count < BASELINE_DAYS_REQUIRED ? null : sum / count;
}
