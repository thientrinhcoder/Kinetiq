// Cân nặng và thành phần cơ thể (`weight`), chu kỳ kinh nguyệt (`menstrual-summary`), chuỗi trong ngày.
// Hai endpoint đầu chưa có dữ liệu thật ở spike 14/11/2026 (tài khoản chưa ghi cân nặng, chu kỳ trả 204):
// hình dạng dưới đây theo Garmin Connect (`dailyWeightSummaries`, khối lượng tính bằng gam) và bản tóm
// tắt chu kỳ của Garmin Health API (`periodStartDate`, `cycleLength`, `periodLength`,
// `fertileWindowStart`, `lengthOfFertileWindow`), cần đối chiếu lại khi có tài khoản ghi dữ liệu.
import {
  bool,
  dateStr,
  first,
  gramsToKg,
  int,
  list,
  nonNeg,
  num,
  parseGarminInstant,
  pick,
  shiftDate,
  vietnamMinuteOf,
} from "./normalize-helpers.js";
import type { CyclePhase, DaySeriesPoint, NormalizedBodyMeasurement, NormalizedCycleDay } from "./normalize-types.js";

// --- cân nặng ----------------------------------------------------------------------------------

/** Phần tử ngày của payload `weight` kèm ngày của nó (`summaryDate`). */
export function weightDays(payload: unknown): Array<{ date: string | null; item: unknown }> {
  return list(payload, "dailyWeightSummaries").map((item) => ({
    date: first(dateStr(pick(item, "summaryDate")), dateStr(pick(item, "latestWeight", "calendarDate"))),
    item,
  }));
}

/**
 * Lần cân sau cùng của một ngày (`latestWeight`, thiếu thì phần tử cuối của `allWeightMetrics`). Mọi số
 * đo đều vắng thì `null` (không có dòng). Cân nặng ≤ 0 thành null.
 */
export function bodyMeasurementOf(
  date: string,
  item: unknown,
  rawPayloadId: string,
): NormalizedBodyMeasurement | null {
  const m = pick(item, "latestWeight") ?? list(item, "allWeightMetrics").at(-1);
  if (m === undefined || m === null) return null;
  const weight = gramsToKg(pick(m, "weight"));
  const row: NormalizedBodyMeasurement = {
    measureDate: date,
    rawPayloadId,
    measuredAt: first(parseGarminInstant(pick(m, "timestampGMT")), parseGarminInstant(pick(m, "date"))),
    weightKg: weight !== null && weight > 0 ? weight : null,
    bmi: nonNeg(pick(m, "bmi")),
    bodyFatPct: nonNeg(pick(m, "bodyFat")),
    bodyWaterPct: nonNeg(pick(m, "bodyWater")),
    boneMassKg: gramsToKg(pick(m, "boneMass")),
    muscleMassKg: gramsToKg(pick(m, "muscleMass")),
    visceralFat: nonNeg(pick(m, "visceralFat")),
    metabolicAge: int(pick(m, "metabolicAge")),
    physiqueRating: int(pick(m, "physiqueRating")),
  };
  const measured = [
    row.weightKg,
    row.bmi,
    row.bodyFatPct,
    row.bodyWaterPct,
    row.boneMassKg,
    row.muscleMassKg,
    row.visceralFat,
    row.metabolicAge,
    row.physiqueRating,
  ];
  return measured.some((v) => v !== null) ? row : null;
}

// --- chu kỳ -------------------------------------------------------------------------------------

/** Chu kỳ dài nhất chấp nhận được, ngày; dài hơn coi như dữ liệu hỏng và cắt ở đây. */
export const MAX_CYCLE_DAYS = 90;

/** Bản tóm tắt chu kỳ trong payload: mảng, hoặc một object. */
function cycleSummaries(payload: unknown): unknown[] {
  return Array.isArray(payload) ? payload : payload && typeof payload === "object" ? [payload] : [];
}

/**
 * Giai đoạn của ngày thứ `day` (từ 1): ngày hành kinh `1…periodLength` là `menstrual`; cửa sổ thụ thai
 * `fertileStart…fertileStart + fertileLength − 1` là `ovulation`; giữa hai khoảng là `follicular`, sau
 * cửa sổ là `luteal`. Thiếu thông tin để phân định thì `null`.
 */
export function cyclePhaseOf(
  day: number,
  periodLength: number | null,
  fertileStart: number | null,
  fertileLength: number | null,
): CyclePhase | null {
  if (periodLength !== null && day <= periodLength) return "menstrual";
  if (fertileStart === null || fertileLength === null) return null;
  if (day < fertileStart) return periodLength === null ? null : "follicular";
  if (day < fertileStart + fertileLength) return "ovulation";
  return "luteal";
}

/**
 * Các ngày của mọi chu kỳ trong payload `menstrual-summary`. Độ dài chu kỳ lấy `cycleLength`, thiếu thì
 * `predictedCycleLength`; thiếu cả hai thì chỉ tới ngày lớn nhất biết được (`dayInCycle`, `periodLength`).
 */
export function cycleDaysOf(payload: unknown, rawPayloadId: string): NormalizedCycleDay[] {
  const out: NormalizedCycleDay[] = [];
  for (const summary of cycleSummaries(payload)) {
    const start = first(dateStr(pick(summary, "periodStartDate")), dateStr(pick(summary, "cycleStartDate")));
    if (!start) continue;
    const periodLength = positive(pick(summary, "periodLength"));
    const fertileStart = positive(pick(summary, "fertileWindowStart"));
    const fertileLength = positive(pick(summary, "lengthOfFertileWindow"));
    const known = first(positive(pick(summary, "cycleLength")), positive(pick(summary, "predictedCycleLength")));
    const length = Math.min(
      MAX_CYCLE_DAYS,
      known ?? Math.max(positive(pick(summary, "dayInCycle")) ?? 0, periodLength ?? 0),
    );
    const predicted = bool(pick(summary, "isPredictedCycle"));
    for (let day = 1; day <= length; day++) {
      out.push({
        cycleDate: shiftDate(start, day - 1),
        rawPayloadId,
        phase: cyclePhaseOf(day, periodLength, fertileStart, fertileLength),
        dayInCycle: day,
        cycleStart: start,
        predicted,
      });
    }
  }
  return out;
}

/** Ngày đầu chu kỳ sớm nhất trong payload `menstrual-summary`; không có thì `null`. */
export function earliestCycleStart(payload: unknown): string | null {
  const starts = cycleSummaries(payload)
    .map((s) => first(dateStr(pick(s, "periodStartDate")), dateStr(pick(s, "cycleStartDate"))))
    .filter((d): d is string => d !== null)
    .sort();
  return starts[0] ?? null;
}

function positive(value: unknown): number | null {
  const n = int(value);
  return n !== null && n > 0 ? n : null;
}

// --- chuỗi trong ngày ---------------------------------------------------------------------------

/** Phút ngoài khoảng này bị bỏ (khớp `IntradaySeriesSchema` của contracts). */
const SERIES_MIN_MINUTE = -1440;
const SERIES_MAX_MINUTE = 2880;

/**
 * Vị trí cột theo danh sách mô tả của Garmin (`[{ …Index, …Key }]`): cột có khoá `key`; không có danh
 * sách hoặc không thấy khoá thì `fallback`.
 */
export function descriptorIndex(descriptors: unknown, key: string, fallback: number): number {
  for (const d of list(descriptors)) {
    const rec = d as Record<string, unknown>;
    const k = Object.entries(rec).find(([name]) => /key$/i.test(name))?.[1];
    const i = Object.entries(rec).find(([name]) => /index$/i.test(name))?.[1];
    if (k === key && typeof i === "number" && Number.isInteger(i) && i >= 0) return i;
  }
  return fallback;
}

/**
 * Chuỗi `[phút, giá trị]` của ngày `date` từ các mẫu `[ts, …giá trị]` của Garmin: `ts` ở cột `tsIndex`,
 * giá trị ở cột `valueIndex`. Mẫu thiếu `ts` bị bỏ; giá trị không phải số thành `null` (khi
 * `keepNullValues`) hoặc bị bỏ. Phút tăng dần; trùng phút thì mẫu sau thắng.
 */
export function seriesPoints(
  date: string,
  samples: readonly unknown[],
  tsIndex: number,
  valueIndex: number,
  keepNullValues: boolean,
): DaySeriesPoint[] {
  const byMinute = new Map<number, number | null>();
  for (const sample of samples) {
    if (!Array.isArray(sample)) continue;
    const ts = parseGarminInstant(sample[tsIndex]);
    if (!ts) continue;
    const value = num(sample[valueIndex]);
    if (value === null && !keepNullValues) continue;
    const minute = vietnamMinuteOf(date, ts);
    if (minute < SERIES_MIN_MINUTE || minute > SERIES_MAX_MINUTE) continue;
    byMinute.set(minute, value);
  }
  return [...byMinute.entries()].sort((a, b) => a[0] - b[0]);
}

/**
 * Giấc ngủ trưa của ngày `date` (`sleep-summaries: [].dailyNapDTOS[]`) thành `[phút bắt đầu, phút kết thúc]`
 * tính từ 00:00 giờ Việt Nam của `date`. Giấc thiếu mốc, kết thúc không sau bắt đầu hay nằm ngoài khoảng
 * chuỗi bị bỏ. Sắp theo phút bắt đầu; trùng phút bắt đầu thì giấc sau thắng.
 */
export function napIntervals(date: string, naps: readonly unknown[]): DaySeriesPoint[] {
  const byStart = new Map<number, number>();
  for (const nap of naps) {
    const start = parseGarminInstant(pick(nap, "napStartTimestampGMT"));
    const end = parseGarminInstant(pick(nap, "napEndTimestampGMT"));
    if (!start || !end || end <= start) continue;
    const startMin = vietnamMinuteOf(date, start);
    const endMin = vietnamMinuteOf(date, end);
    if (startMin < SERIES_MIN_MINUTE || endMin > SERIES_MAX_MINUTE || endMin <= startMin) continue;
    byStart.set(startMin, endMin);
  }
  return [...byStart.entries()].sort((a, b) => a[0] - b[0]);
}
