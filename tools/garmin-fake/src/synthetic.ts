// Dữ liệu tổng hợp cho endpoint mà spike chưa có số thật: cân nặng (tài khoản spike chưa ghi lần cân nào)
// và chu kỳ kinh nguyệt (tài khoản spike trả 204). Số suy ra hoàn toàn từ ngày, không ngẫu nhiên, nên
// cùng ngày luôn cho cùng payload. Chỉ dùng cho kiểm thử cục bộ: hình dạng theo Garmin Connect
// (`dailyWeightSummaries`, khối lượng tính bằng gam; tóm tắt chu kỳ `periodStartDate`, `cycleLength`, …).

const DAY_MS = 86_400_000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const dayNumber = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
const dateOfDay = (day: number): string => new Date(day * DAY_MS).toISOString().slice(0, 10);

export const isDate = (value: string): boolean => DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** Ngày có lần cân: mỗi ba ngày một lần (ngày lẻ khác không có dữ liệu, kiểm thử được ca thiếu). */
const weighedOn = (day: number): boolean => day % 3 === 0;

/** Một lần cân lúc 06:30 giờ Việt Nam (23:30 UTC hôm trước); khối lượng tính bằng gam như Garmin. */
function weightMetric(day: number): Record<string, unknown> {
  const date = dateOfDay(day);
  const step = day % 7;
  const weightGrams = 68_400 + step * 150;
  const timestampGMT = Date.parse(`${date}T00:00:00Z`) - 30 * 60_000;
  return {
    samplePk: day,
    date: timestampGMT + 7 * 3_600_000,
    calendarDate: date,
    timestampGMT,
    weight: weightGrams,
    bmi: Math.round((weightGrams / 1000 / (1.72 * 1.72)) * 10) / 10,
    bodyFat: 18.5 + step * 0.1,
    bodyWater: 56.2 - step * 0.1,
    boneMass: 3_100,
    muscleMass: 30_800 + step * 50,
    // Cân không đo được mỡ nội tạng và tuổi trao đổi chất: để null như cân Garmin không hỗ trợ.
    visceralFat: null,
    metabolicAge: null,
    physiqueRating: null,
    sourceType: "INDEX_SCALE",
  };
}

/** Payload `weight/range/{start}/{end}` cho một khoảng ngày. */
export function weightRange(start: string, end: string): Record<string, unknown> {
  const summaries: unknown[] = [];
  for (let day = dayNumber(end); day >= dayNumber(start); day--) {
    if (!weighedOn(day)) continue;
    const metric = weightMetric(day);
    summaries.push({
      summaryDate: dateOfDay(day),
      numOfWeightEntries: 1,
      minWeight: metric.weight,
      maxWeight: metric.weight,
      latestWeight: metric,
      allWeightMetrics: [metric],
    });
  }
  return { dailyWeightSummaries: summaries, totalAverage: null, previousDateWeight: null, nextDateWeight: null };
}

/** Payload rỗng của `weight/range` (tài khoản không ghi cân nặng), cùng vỏ với Garmin. */
export const emptyWeightRange = (): Record<string, unknown> => ({
  dailyWeightSummaries: [],
  totalAverage: null,
  previousDateWeight: null,
  nextDateWeight: null,
});

/** Chu kỳ 28 ngày, hành kinh 5 ngày, cửa sổ thụ thai từ ngày 12 dài 6 ngày; mốc 2026-10-03. */
const CYCLE_ANCHOR = dayNumber("2026-10-03");
const CYCLE_LENGTH = 28;

/** Tóm tắt chu kỳ chứa ngày `date` (`menstrualcycle/summary/{date}`). */
export function menstrualSummary(date: string): Record<string, unknown> {
  const day = dayNumber(date);
  const offset = (((day - CYCLE_ANCHOR) % CYCLE_LENGTH) + CYCLE_LENGTH) % CYCLE_LENGTH;
  const start = dateOfDay(day - offset);
  return {
    periodStartDate: start,
    cycleLength: CYCLE_LENGTH,
    periodLength: 5,
    fertileWindowStart: 12,
    lengthOfFertileWindow: 6,
    dayInCycle: offset + 1,
    isPredictedCycle: false,
  };
}
