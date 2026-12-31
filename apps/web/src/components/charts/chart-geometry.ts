import type { DerivedGap, IntradaySeries, MetricBaseline, MetricCode, MetricDefinition, TrendBucket, TrendResponse } from "@kinetiq/contracts";

/** Một giai đoạn chu kỳ của lớp phủ xu hướng (`TrendResponse.cycle`). */
export type TrendCyclePhase = NonNullable<TrendResponse["cycle"]>[number];

/*
 * Hàm toạ độ thuần của thư viện biểu đồ: không React, không DOM, để dùng ở server component, client
 * component và test. Số đo theo docs/design/charts.md (§1.1 khung, §4 xu hướng, §5 trong ngày, §6, §7).
 */

// ---------------------------------------------------------------------------------------------------
// Khung chung
// ---------------------------------------------------------------------------------------------------

/** Lòng thẻ ở 402×874 (370 − 2×16); dùng khi chưa đo được bề rộng thật (dựng ở máy chủ). */
export const DEFAULT_CHART_WIDTH = 338;
/** Lề phải dành cho nhãn trục dọc (40) cộng khe 8 giữa vùng vẽ và nhãn. */
export const AXIS_GUTTER = 48;
/** Nhãn trục dọc canh trái tại `x = P + 8`. */
export const AXIS_LABEL_OFFSET = 8;

/** Bề rộng vùng vẽ `P` từ bề rộng lòng thẻ: 338 → 290, 366 → 318. */
export function plotWidth(width: number): number {
  return Number.isFinite(width) ? Math.max(0, width - AXIS_GUTTER) : DEFAULT_CHART_WIDTH - AXIS_GUTTER;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Ước lượng bề rộng chữ `text-caption` (12px, số tabular) để bỏ nhãn đè nhau. */
export function captionTextWidth(text: string): number {
  return text.length * 6.6;
}

// ---------------------------------------------------------------------------------------------------
// Ngày dạng `YYYY-MM-DD` (giờ Việt Nam đã nằm sẵn trong khoá, không đổi múi giờ)
// ---------------------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;
const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface DateKeyParts {
  year: number;
  month: number;
  day: number;
  /** 1 = Thứ Hai … 7 = Chủ Nhật. */
  weekday: number;
}

/** Tách khoá ngày; khoá sai dạng hoặc ngày không có thật ném `RangeError`. */
export function parseDateKey(key: string): DateKeyParts {
  const match = DATE_KEY.exec(key);
  if (!match) throw new RangeError(`Ngày không hợp lệ: ${key}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    throw new RangeError(`Ngày không hợp lệ: ${key}`);
  }
  const weekday = utc.getUTCDay();
  return { year, month, day, weekday: weekday === 0 ? 7 : weekday };
}

/** Cộng `days` ngày vào khoá ngày. */
export function addDaysToKey(key: string, days: number): string {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day) + days * DAY_MS).toISOString().slice(0, 10);
}

const pad2 = (n: number) => String(n).padStart(2, "0");
const WEEKDAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"] as const;
const WEEKDAY_LONG = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"] as const;

/** `05/11`. */
export function formatDayMonth(key: string): string {
  const { month, day } = parseDateKey(key);
  return `${pad2(day)}/${pad2(month)}`;
}

/** `01/12/2026`. */
export function formatDayMonthYear(key: string): string {
  const { year, month, day } = parseDateKey(key);
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** `Thứ Năm, 05/11`. */
export function formatWeekdayDayMonth(key: string): string {
  return `${WEEKDAY_LONG[parseDateKey(key).weekday - 1]}, ${formatDayMonth(key)}`;
}

/** Tên một kỳ: `Tuần 07/12–13/12/2026`, `Tháng 12/2026`, `Năm 2026`; kỳ ngày như thường `Thứ Năm, 05/11`. */
export function formatTrendPeriod(start: string, bucket: TrendBucket | undefined): string {
  if (bucket === undefined || bucket === "day") return formatWeekdayDayMonth(start);
  const { year, month } = parseDateKey(start);
  if (bucket === "year") return `Năm ${year}`;
  if (bucket === "month") return `Tháng ${month}/${year}`;
  const lastDay = new Date(Date.parse(`${start}T00:00:00Z`) + 6 * DAY_MS).toISOString().slice(0, 10);
  return `Tuần ${formatDayMonth(start)}–${formatDayMonthYear(lastDay)}`;
}

/** Nhãn ngắn trục 7 ngày: `T2` … `CN`. */
export function weekdayShort(key: string): string {
  return WEEKDAY_SHORT[parseDateKey(key).weekday - 1] ?? "";
}

// ---------------------------------------------------------------------------------------------------
// Biểu đồ xu hướng (§4)
// ---------------------------------------------------------------------------------------------------

/** Toạ độ dọc trong SVG xu hướng: vùng vẽ y 8…152, nhãn ngang 160…176; có dải chu kỳ thì SVG cao 196. */
export const TREND_SVG = {
  plotTop: 8,
  plotBottom: 152,
  cycleTop: 160,
  cycleHeight: 12,
  height: 176,
  heightWithCycle: 196,
} as const;

/** Dấu của xu hướng: cột cho tổng theo ngày và điểm, đường cho số đo sinh lý liên tục (§4). */
export type TrendMark = "bar" | "line";

/** Điểm 0–100 và Strain 0–21: cột, miền cố định. */
const SCORE_100_CODES: ReadonlySet<MetricCode> = new Set<MetricCode>([
  "recovery.score",
  "sleep.score",
  "stress.self_avg",
  "stress.self_sleep_avg",
]);
const BAR_FORMATS: ReadonlySet<MetricDefinition["format"]> = new Set(["duration", "steps", "kcal", "distance"]);
const COUNT_UNITS: ReadonlySet<string> = new Set(["TRIMP", "tầng", "ml", "phút", "lần"]);

/** `true` với mã trên thang 0–100 cố định (Hồi phục, Giấc ngủ, Căng thẳng và Năng lượng tự tính `energy.self_*`). */
export function isScore100(code: MetricCode): boolean {
  return SCORE_100_CODES.has(code) || code.startsWith("energy.self_");
}

export function trendMarkFor(code: MetricCode, def: Pick<MetricDefinition, "format" | "unit">): TrendMark {
  if (isScore100(code) || code === "strain.day") return "bar";
  if (BAR_FORMATS.has(def.format)) return "bar";
  if (def.format === "integer" && def.unit !== null && COUNT_UNITS.has(def.unit)) return "bar";
  return "line";
}

export interface ValueDomain {
  min: number;
  max: number;
  /** Ba mốc nhãn: dưới, giữa, trên. */
  ticks: [number, number, number];
  /** `true` với mốc giờ: giờ muộn hơn nằm dưới (sau nửa đêm dưới trước nửa đêm). */
  inverted: boolean;
}

/** Bước tròn nhỏ nhất dạng 1, 2, 5 × 10ⁿ không nhỏ hơn `x` (x > 0). */
export function niceStep(x: number): number {
  if (!(x > 0) || !Number.isFinite(x)) return 1;
  const exponent = Math.floor(Math.log10(x));
  const base = 10 ** exponent;
  for (const factor of [1, 2, 5, 10]) {
    if (factor * base >= x - 1e-9) return factor * base;
  }
  return 10 * base;
}

const CLOCK_STEPS = [15, 30, 60, 120, 180, 240] as const;
/** Bước trục thời lượng theo phút, để nhãn rơi vào giờ tròn (`4g`, `8g`). */
const DURATION_STEPS = [15, 30, 60, 120, 180, 240, 360, 480, 600] as const;

function steppedDomain(lo: number, hi: number, step: number, inverted: boolean): ValueDomain {
  const min = Math.floor(lo / step + 1e-9) * step;
  let max = Math.ceil(hi / step - 1e-9) * step;
  if (max <= min) max = min + 2 * step;
  if (Math.round((max - min) / step) % 2 === 1) max += step;
  return { min, max, ticks: [min, (min + max) / 2, max], inverted };
}

/**
 * Miền trục dọc của xu hướng (§4.3): điểm 0–100 và Strain 0–21 cố định; cột khác 0 tới mốc tròn trên
 * `max(dữ liệu, cao của nền)` (thời lượng theo bước giờ tròn); đường theo min/max của dữ liệu và dải nền, đệm 10%, khoảng tối thiểu 4 đơn
 * vị, làm tròn ra bước 1, 2, 5 × 10ⁿ; mốc giờ theo phút, bước 15 phút trở lên, đảo chiều.
 */
export function trendDomain(
  code: MetricCode,
  def: Pick<MetricDefinition, "format" | "unit">,
  values: ReadonlyArray<number | null>,
  baseline: Pick<MetricBaseline, "low" | "high"> | null,
): ValueDomain {
  if (isScore100(code)) return { min: 0, max: 100, ticks: [0, 50, 100], inverted: false };
  if (code === "strain.day") return { min: 0, max: 21, ticks: [0, 10, 21], inverted: false };
  const present = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const bounds = baseline ? [...present, baseline.low, baseline.high] : present;
  if (trendMarkFor(code, def) === "bar") {
    const top = Math.max(0, ...bounds);
    const step =
      def.format === "duration"
        ? (DURATION_STEPS.find((s) => s >= top / 8) ?? 600)
        : niceStep((top > 0 ? top : 1) / 8);
    return steppedDomain(0, top > 0 ? top : step * 2, step, false);
  }
  if (bounds.length === 0) return { min: 0, max: 4, ticks: [0, 2, 4], inverted: def.format === "clock" };
  let lo = Math.min(...bounds);
  let hi = Math.max(...bounds);
  const pad = (hi - lo) * 0.1;
  const nonNegative = lo >= 0 && def.format !== "clock";
  lo = nonNegative ? Math.max(0, lo - pad) : lo - pad;
  hi += pad;
  const minSpan = def.format === "clock" ? 60 : 4;
  if (hi - lo < minSpan) {
    const center = (hi + lo) / 2;
    lo = nonNegative ? Math.max(0, center - minSpan / 2) : center - minSpan / 2;
    hi = lo + minSpan;
  }
  if (def.format === "clock") {
    const step = CLOCK_STEPS.find((s) => s >= (hi - lo) / 4) ?? 240;
    return steppedDomain(lo, hi, step, true);
  }
  return steppedDomain(lo, hi, niceStep((hi - lo) / 4), false);
}

/** Toạ độ dọc của một giá trị trong miền, vùng vẽ từ `top` tới `bottom`. */
export function valueY(value: number, domain: ValueDomain, top: number, bottom: number): number {
  const span = domain.max - domain.min || 1;
  const t = Math.min(1, Math.max(0, (value - domain.min) / span));
  return round2(domain.inverted ? top + t * (bottom - top) : bottom - t * (bottom - top));
}

/** Bề rộng một ngày: `P / range`. */
export function slotWidth(plot: number, count: number): number {
  return count > 0 ? plot / count : plot;
}

/** Tâm slot thứ `index`. */
export function slotCenter(index: number, slot: number): number {
  return round2((index + 0.5) * slot);
}

/**
 * Bề rộng cột theo khoảng (§4.2): 7 ngày `min(24, slot × 0,6)`, 30 ngày `slot × 0,6` làm tròn (6px ở cả hai
 * cỡ như bảng đặc tả), 90 ngày `max(2, slot − 1)`.
 */
export function barWidth(count: number, slot: number): number {
  if (count <= 7) return round2(Math.min(24, slot * 0.6));
  if (count <= 30) return Math.max(2, Math.round(slot * 0.6));
  return round2(Math.max(2, slot - 1));
}

/** Bo đỉnh cột: 4 (7 ngày), 2 (30 ngày), 0 (90 ngày). */
export function barRadius(count: number): number {
  if (count <= 7) return 4;
  if (count <= 30) return 2;
  return 0;
}

/** Ngày gần nhất với toạ độ ngang `x` trong vùng vẽ, kẹp vào 0…count − 1. */
export function indexAtX(x: number, slot: number, count: number): number {
  if (count <= 0 || !(slot > 0)) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor(x / slot)));
}

export interface PlotPoint {
  x: number;
  y: number;
}

/**
 * Đường tách thành nhiều đoạn tại mỗi điểm `null` (không nối, không nội suy, không vẽ 0); điểm đứng riêng
 * (hai bên đều thiếu) trả riêng để vẽ chấm.
 */
export function lineSegments(points: ReadonlyArray<PlotPoint | null>): { paths: string[]; isolated: PlotPoint[] } {
  const paths: string[] = [];
  const isolated: PlotPoint[] = [];
  let run: PlotPoint[] = [];
  const flush = () => {
    if (run.length === 1) isolated.push(run[0] as PlotPoint);
    if (run.length > 1) paths.push(run.map((p, i) => `${i === 0 ? "M" : "L"}${round2(p.x)} ${round2(p.y)}`).join(" "));
    run = [];
  };
  for (const point of points) {
    if (point) run.push(point);
    else flush();
  }
  flush();
  return { paths, isolated };
}

/** Đường dẫn cột bo hai góc trên `r`, đáy phẳng. */
export function topRoundedBarPath(x: number, y: number, width: number, height: number, r: number): string {
  const radius = Math.max(0, Math.min(r, width / 2, height));
  const bottom = round2(y + height);
  const right = round2(x + width);
  if (radius === 0) return `M${round2(x)} ${bottom} V${round2(y)} H${right} V${bottom} Z`;
  return [
    `M${round2(x)} ${bottom}`,
    `V${round2(y + radius)}`,
    `Q${round2(x)} ${round2(y)} ${round2(x + radius)} ${round2(y)}`,
    `H${round2(right - radius)}`,
    `Q${right} ${round2(y)} ${right} ${round2(y + radius)}`,
    `V${bottom}`,
    "Z",
  ].join(" ");
}

export interface AxisTick {
  x: number;
  label: string;
  /** Nhãn của hôm nay: `text-text font-semibold`. */
  emphasis: boolean;
}

/**
 * Nhãn của các kỳ: năm ghi mọi năm; tuần trong khoảng ngắn ghi ngày đầu tuần; còn lại ghi kỳ đầu tiên của mỗi quý,
 * nửa năm hoặc năm tuỳ độ dài, để nhãn cách đều và không đè nhau.
 */
function periodTicks(dates: ReadonlyArray<string>, slot: number, bucket: TrendBucket): AxisTick[] {
  const at = (index: number, label: string): AxisTick => ({ x: slotCenter(index, slot), label, emphasis: false });
  if (bucket === "year") return dates.map((date, i) => at(i, date.slice(0, 4)));
  if (bucket === "week" && dates.length <= 26) return dates.map((date, i) => at(i, formatDayMonth(date)));
  const months = bucket === "month" ? dates.length : dates.length / 4.35;
  const step = months <= 6 ? 1 : months <= 18 ? 3 : months <= 30 ? 6 : 12;
  return dates.flatMap((date, i) => {
    const { year, month } = parseDateKey(date);
    const previous = i > 0 ? parseDateKey(dates[i - 1] as string).month : null;
    if ((month - 1) % step !== 0 || previous === month || (previous === null && bucket === "week")) return [];
    return [at(i, step === 12 ? String(year) : `${pad2(month)}/${year}`)];
  });
}

/**
 * Nhãn trục ngang (§4.2): 7 ngày mỗi ngày `T2`…`CN`; 30 ngày mỗi Thứ Hai `02/11`; 90 ngày ngày 1 mỗi tháng
 * `Tháng 11`. Nhãn sát mép đẩy vào trong SVG; nhãn đè nhau thì bỏ, ưu tiên giữ nhãn gần hôm nay (bên phải).
 */
export function trendXTicks(
  dates: ReadonlyArray<string>,
  plot: number,
  svgWidth: number,
  today?: string,
  bucket: TrendBucket = "day",
): AxisTick[] {
  const slot = slotWidth(plot, dates.length);
  const candidates: AxisTick[] = bucket === "day" ? [] : periodTicks(dates, slot, bucket);
  if (bucket === "day") dates.forEach((date, index) => {
    const { weekday, day, month } = parseDateKey(date);
    const label =
      dates.length <= 7
        ? weekdayShort(date)
        : dates.length <= 31
          ? weekday === 1
            ? formatDayMonth(date)
            : null
          : day === 1
            ? `Tháng ${month}`
            : null;
    if (label) candidates.push({ x: slotCenter(index, slot), label, emphasis: date === today });
  });
  const kept: AxisTick[] = [];
  let leftEdge = svgWidth;
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    const candidate = candidates[i] as AxisTick;
    const half = captionTextWidth(candidate.label) / 2;
    // Nhãn sát mép được đẩy vào trong SVG thay vì bỏ (`02/11` ở ngày đầu khoảng 30 ngày).
    const x = Math.min(Math.max(candidate.x, half), svgWidth - half);
    if (x + half > leftEdge - 4) continue;
    kept.unshift({ ...candidate, x });
    leftEdge = x - half;
  }
  return kept;
}

export interface CycleBand {
  x: number;
  width: number;
  phase: TrendCyclePhase["phase"];
  start: string;
  end: string;
  /** Xen kẽ nền `surface-raised` / `surface-pressed`. */
  alternate: boolean;
}

/** Đoạn dải chu kỳ (§4.7): từ slot `start` tới hết slot `end`, cách nhau 2px; đoạn ngoài cửa sổ bị cắt. */
export function cycleBands(dates: ReadonlyArray<string>, plot: number, cycle: ReadonlyArray<TrendCyclePhase>): CycleBand[] {
  if (dates.length === 0) return [];
  const slot = slotWidth(plot, dates.length);
  const first = dates[0] as string;
  const last = dates[dates.length - 1] as string;
  return cycle
    .filter((c) => c.end >= first && c.start <= last)
    .map((c, i) => {
      const startIndex = Math.max(0, dates.indexOf(c.start < first ? first : c.start));
      const endIndex = dates.indexOf(c.end > last ? last : c.end);
      const x = round2(startIndex * slot);
      const width = round2(Math.max(0, (endIndex + 1) * slot - x - 2));
      return { x, width, phase: c.phase, start: c.start, end: c.end, alternate: i % 2 === 1 };
    })
    .filter((band) => band.width > 0);
}

/** Giai đoạn chu kỳ chứa ngày `date`, hoặc `undefined`. */
export function cyclePhaseOn(cycle: ReadonlyArray<TrendCyclePhase> | undefined, date: string): TrendCyclePhase | undefined {
  return cycle?.find((c) => c.start <= date && date <= c.end);
}

// ---------------------------------------------------------------------------------------------------
// Đường cong trong ngày 24 giờ (§5)
// ---------------------------------------------------------------------------------------------------

export const MINUTES_PER_DAY = 1440;
/** Khối 10 phút: 144 khối một ngày. */
export const BLOCK_MINUTES = 10;
export const BLOCKS_PER_DAY = MINUTES_PER_DAY / BLOCK_MINUTES;

/** Toạ độ dọc trong SVG trong ngày: dải trạng thái 0…10, vùng vẽ 16…144, nhãn ngang 152…168. */
export const DAY_SVG = {
  trackTop: 0,
  trackHeight: 10,
  plotTop: 16,
  plotBottom: 144,
  axisTop: 152,
  height: 172,
} as const;

/** Khoảng phút `[startMin, endMin)` tính từ 00:00 giờ Việt Nam của ngày đang xem. */
export interface MinuteRange {
  startMin: number;
  endMin: number;
}

/** Cửa sổ trục ngang: mặc định 00:00…24:00. */
export interface MinuteWindow {
  from: number;
  to: number;
}

export const FULL_DAY: MinuteWindow = { from: 0, to: MINUTES_PER_DAY };

/** Toạ độ ngang của một phút, kẹp vào cửa sổ. */
export function minuteX(minute: number, plot: number, window: MinuteWindow = FULL_DAY): number {
  const span = window.to - window.from || 1;
  const t = Math.min(1, Math.max(0, (minute - window.from) / span));
  return round2(t * plot);
}

/** Phút tại toạ độ ngang `x`. */
export function minuteAtX(x: number, plot: number, window: MinuteWindow = FULL_DAY): number {
  if (!(plot > 0)) return window.from;
  const t = Math.min(1, Math.max(0, x / plot));
  return window.from + t * (window.to - window.from);
}

/** Cắt khoảng vào cửa sổ; nằm ngoài hẳn trả `null`. */
export function clipRange(range: MinuteRange, window: MinuteWindow = FULL_DAY): MinuteRange | null {
  const startMin = Math.max(window.from, range.startMin);
  const endMin = Math.min(window.to, range.endMin);
  return endMin > startMin ? { startMin, endMin } : null;
}

/** Hợp các khoảng chồng hoặc liền nhau, sắp tăng. */
export function mergeRanges(ranges: ReadonlyArray<MinuteRange>): MinuteRange[] {
  const sorted = [...ranges].filter((r) => r.endMin > r.startMin).sort((a, b) => a.startMin - b.startMin);
  const merged: MinuteRange[] = [];
  for (const r of sorted) {
    const last = merged[merged.length - 1];
    if (last && r.startMin <= last.endMin) last.endMin = Math.max(last.endMin, r.endMin);
    else merged.push({ ...r });
  }
  return merged;
}

/** Phần của `[from, to)` không thuộc khoảng nào trong `known`. */
export function uncoveredRanges(known: ReadonlyArray<MinuteRange>, from: number, to: number): MinuteRange[] {
  const result: MinuteRange[] = [];
  let cursor = from;
  for (const r of mergeRanges(known)) {
    if (r.endMin <= cursor) continue;
    if (r.startMin >= to) break;
    if (r.startMin > cursor) result.push({ startMin: cursor, endMin: Math.min(r.startMin, to) });
    cursor = Math.max(cursor, r.endMin);
  }
  if (cursor < to) result.push({ startMin: cursor, endMin: to });
  return result;
}

/** Bước lấy mẫu của chuỗi (khoảng cách phút nhỏ nhất giữa hai mẫu liền); chuỗi ít hơn hai điểm cho `fallback`. */
export function seriesStep(series: IntradaySeries, fallback = 2): number {
  let step = Number.POSITIVE_INFINITY;
  for (let i = 1; i < series.length; i += 1) {
    step = Math.min(step, (series[i] as IntradaySeries[number])[0] - (series[i - 1] as IntradaySeries[number])[0]);
  }
  return Number.isFinite(step) && step > 0 ? step : fallback;
}

/** Khoảng chuỗi có mẫu (kể cả mẫu `null` có chủ đích): từ mẫu đầu tới hết bước của mẫu cuối. */
export function seriesExtent(series: IntradaySeries): MinuteRange | null {
  if (series.length === 0) return null;
  const first = (series[0] as IntradaySeries[number])[0];
  const last = (series[series.length - 1] as IntradaySeries[number])[0];
  return { startMin: first, endMin: last + seriesStep(series) };
}

/**
 * Giá trị theo khối 10 phút (§5.3): trung bình các mẫu được tính trong khối; khối có dưới một nửa số mẫu
 * dự kiến được tính thì để trống (`null`). Trả 144 phần tử cho 00:00…24:00.
 */
export function blockAverages(series: IntradaySeries, blockMinutes = BLOCK_MINUTES): Array<number | null> {
  const step = seriesStep(series);
  const expected = Math.max(1, Math.round(blockMinutes / step));
  const count = Math.round(MINUTES_PER_DAY / blockMinutes);
  const sums = new Array<number>(count).fill(0);
  const counts = new Array<number>(count).fill(0);
  for (const [minute, value] of series) {
    if (value === null || minute < 0 || minute >= MINUTES_PER_DAY) continue;
    const block = Math.floor(minute / blockMinutes);
    sums[block] = (sums[block] ?? 0) + value;
    counts[block] = (counts[block] ?? 0) + 1;
  }
  return sums.map((sum, i) => {
    const n = counts[i] ?? 0;
    return n > 0 && n * 2 >= expected ? Math.round((sum / n) * 10) / 10 : null;
  });
}

/** Khối 10 phút chứa phút `minute`, kẹp vào 0…143. */
export function blockAt(minute: number, blockMinutes = BLOCK_MINUTES): number {
  const last = Math.round(MINUTES_PER_DAY / blockMinutes) - 1;
  return Math.min(last, Math.max(0, Math.floor(minute / blockMinutes)));
}

/** Giá trị chuỗi gần nhất với phút `minute` trong nửa bước; không có thì `null`. */
export function seriesValueAt(series: IntradaySeries, minute: number): { minute: number; value: number | null } | null {
  if (series.length === 0) return null;
  const step = seriesStep(series);
  let best: IntradaySeries[number] | null = null;
  for (const point of series) {
    if (!best || Math.abs(point[0] - minute) < Math.abs(best[0] - minute)) best = point;
  }
  if (!best || Math.abs(best[0] - minute) > step) return null;
  return { minute: best[0], value: best[1] };
}

/** Khoảng trống (`gaps`) chứa phút `minute`. */
export function gapAt<T extends MinuteRange>(gaps: ReadonlyArray<T>, minute: number): T | undefined {
  return gaps.find((g) => minute >= g.startMin && minute < g.endMin);
}

export interface StyledSegment<K extends string> {
  key: K;
  /** Đoạn trong khoảng Không đo: Năng lượng vẫn ước tính, vẽ nét đứt (§5.2). */
  estimated: boolean;
  d: string;
}

/**
 * Đường chia theo kiểu: mỗi cặp mẫu liền có giá trị tạo một đoạn mang kiểu `styleOf(giá trị đầu đoạn)`;
 * đoạn liền nhau cùng kiểu và cùng cờ ước tính gộp thành một đường. Mẫu `null`, khoảng cách lớn hơn hai
 * bước, hay ranh giới `breaks` (ngủ, vận động) cắt đường.
 */
export function styledSegments<K extends string>(
  series: IntradaySeries,
  toPoint: (minute: number, value: number) => PlotPoint,
  styleOf: (value: number) => K,
  options: { estimatedRanges?: ReadonlyArray<MinuteRange>; breaks?: ReadonlyArray<MinuteRange> } = {},
): StyledSegment<K>[] {
  const step = seriesStep(series);
  const estimatedRanges = options.estimatedRanges ?? [];
  const breaks = options.breaks ?? [];
  const segments: Array<{ key: K; estimated: boolean; points: PlotPoint[] }> = [];
  for (let i = 1; i < series.length; i += 1) {
    const [m0, v0] = series[i - 1] as IntradaySeries[number];
    const [m1, v1] = series[i] as IntradaySeries[number];
    if (v0 === null || v1 === null || m1 - m0 > step * 2) continue;
    const mid = (m0 + m1) / 2;
    if (gapAt(breaks, mid)) continue;
    const key = styleOf(v0);
    const estimated = gapAt(estimatedRanges, mid) !== undefined;
    const last = segments[segments.length - 1];
    const p0 = toPoint(m0, v0);
    const p1 = toPoint(m1, v1);
    const lastPoint = last?.points[last.points.length - 1];
    if (last && last.key === key && last.estimated === estimated && lastPoint && lastPoint.x === p0.x && lastPoint.y === p0.y) {
      last.points.push(p1);
    } else {
      segments.push({ key, estimated, points: [p0, p1] });
    }
  }
  return segments.map(({ key, estimated, points }) => ({
    key,
    estimated,
    d: points.map((p, i) => `${i === 0 ? "M" : "L"}${round2(p.x)} ${round2(p.y)}`).join(" "),
  }));
}

/**
 * Cao phần thân dưới tiêu đề của thẻ trong ngày, giống nhau ở mọi trạng thái: dòng đọc số 48 + 12 + SVG
 * 172; Căng thẳng thêm 12 + thanh thời gian 8 + 12 + chú giải ba dòng 68; Năng lượng thêm 12 + bốn dải hai
 * dòng 44 (+ 24 khi có Body Battery).
 */
export function dayBodyHeight(kind: "stress" | "energy" | "series", withVendor = false): number {
  const base = 48 + 12 + DAY_SVG.height;
  if (kind === "stress") return base + 12 + 8 + 12 + 68;
  if (kind === "energy") return base + 12 + 44 + (withVendor ? 24 : 0);
  return base;
}

/** Ba loại khoảng trên dải trạng thái (y 0…10) và trong vùng vẽ. */
export interface DayTrack {
  sleep: MinuteRange[];
  activity: MinuteRange[];
  unmeasured: MinuteRange[];
}

export interface DayTrackInput {
  gaps: ReadonlyArray<DerivedGap>;
  series: IntradaySeries;
  /** Giấc ngủ chính lấy từ màn Giấc ngủ, dùng khi `gaps` không có khoảng `sleep` (§5.1). */
  sleep?: MinuteRange | null;
  /** Khoảng vận động lấy từ hoạt động trong ngày (chuỗi Garmin không có `gaps`). */
  activities?: ReadonlyArray<MinuteRange>;
  /** Phút hiện tại khi ngày đang xem là hôm nay; `null` với ngày đã qua. */
  now: number | null;
  window?: MinuteWindow;
  /** Sau mẫu cuối là giấc ngủ đêm nay (Năng lượng có `atBed`: cửa sổ kết thúc lúc đi ngủ). */
  sleepAfterSeries?: boolean;
}

/**
 * Khoảng ngủ, vận động, không đo của trục 24 giờ (§5.1): theo `gaps`, thêm giấc ngủ và hoạt động truyền
 * vào. Hôm nay, phút trước "bây giờ" không có mẫu và không thuộc khoảng nào vẽ như Không đo; bên phải
 * "bây giờ" là tương lai, để trống. Ngày đã qua không tự thêm Không đo ngoài `gaps`.
 */
export function dayTrack({ gaps, series, sleep, activities = [], now, window = FULL_DAY, sleepAfterSeries = false }: DayTrackInput): DayTrack {
  // Hôm nay: không vẽ gì sau "bây giờ", kể cả khoảng ngủ hay không đo đã biết trước.
  const visible: MinuteWindow = now === null ? window : { from: window.from, to: Math.max(window.from, Math.min(window.to, now)) };
  const clip = (ranges: ReadonlyArray<MinuteRange>) =>
    mergeRanges(ranges.flatMap((r) => clipRange(r, visible) ?? []));
  const extent = seriesExtent(series);
  const sleepGaps = gapsOfKind(gaps, "sleep");
  const sleepRanges = [...sleepGaps, ...(sleepGaps.length === 0 && sleep ? [sleep] : [])];
  if (sleepAfterSeries && extent) sleepRanges.push({ startMin: extent.endMin, endMin: visible.to });
  const track: DayTrack = {
    sleep: clip(sleepRanges),
    activity: clip([...gapsOfKind(gaps, "activity"), ...activities]),
    unmeasured: clip(gapsOfKind(gaps, "unmeasured")),
  };
  if (now !== null) {
    const known = [...track.sleep, ...track.activity, ...track.unmeasured, ...(extent ? [extent] : [])];
    track.unmeasured = clip([...track.unmeasured, ...uncoveredRanges(known, visible.from, visible.to)]);
  }
  return track;
}

/** Loại khoảng chứa phút `minute` theo thứ tự ưu tiên Vận động, Không đo, Ngủ. */
export function trackKindAt(track: DayTrack, minute: number): keyof DayTrack | null {
  if (gapAt(track.activity, minute)) return "activity";
  if (gapAt(track.unmeasured, minute)) return "unmeasured";
  if (gapAt(track.sleep, minute)) return "sleep";
  return null;
}

/** Mốc trục ngang trong ngày: `00:00 06:00 12:00 18:00 24:00`; cửa sổ riêng (khoảng ngủ) mỗi 2 giờ. */
export function dayXTicks(plot: number, window: MinuteWindow = FULL_DAY): Array<{ x: number; minute: number }> {
  const every = window.from === 0 && window.to === MINUTES_PER_DAY ? 360 : 120;
  const ticks: Array<{ x: number; minute: number }> = [];
  for (let m = Math.ceil(window.from / every) * every; m <= window.to; m += every) {
    ticks.push({ x: minuteX(m, plot, window), minute: m });
  }
  return ticks;
}

/** Miền dọc của chuỗi Garmin: nhịp tim theo bội 10, SpO2 80–100, Body Battery 0–100 (§5.5). */
export function intradayDomain(code: MetricCode, series: IntradaySeries): ValueDomain {
  if (code === "spo2.hourly") return { min: 80, max: 100, ticks: [80, 90, 100], inverted: false };
  if (code === "energy.vendor_series") return { min: 0, max: 100, ticks: [0, 50, 100], inverted: false };
  const values = series.flatMap(([, v]) => (v === null ? [] : [v]));
  if (code === "hr.series" && values.length > 0) {
    // Biên làm tròn tới bội 10, khoảng là bội 20 để mốc giữa cũng tròn chục (50, 110, 170).
    const min = Math.floor(Math.min(...values) / 10) * 10;
    let max = Math.ceil(Math.max(...values) / 10) * 10;
    if (max <= min) max = min + 20;
    if ((max - min) % 20 !== 0) max += 10;
    return { min, max, ticks: [min, (min + max) / 2, max], inverted: false };
  }
  const lo = values.length > 0 ? Math.min(...values) : 0;
  const hi = values.length > 0 ? Math.max(...values) : 4;
  return steppedDomain(lo - (hi - lo) * 0.1, hi + (hi - lo) * 0.1, niceStep(Math.max(1, hi - lo) / 4), false);
}

/** Khoảng vận động, ngủ, không đo từ `gaps` của Căng thẳng/Năng lượng theo loại. */
export function gapsOfKind(gaps: ReadonlyArray<DerivedGap>, kind: DerivedGap["kind"]): MinuteRange[] {
  return gaps.filter((g) => g.kind === kind).map(({ startMin, endMin }) => ({ startMin, endMin }));
}

// ---------------------------------------------------------------------------------------------------
// Cột giai đoạn ngủ (§6) và thanh vùng nhịp tim (§7)
// ---------------------------------------------------------------------------------------------------

/** Cao thanh giai đoạn: phút / phút lớn nhất × 112, tối thiểu 4 khi > 0; 0 phút hay thiếu không vẽ. */
/** Cao vùng bốn cột giai đoạn ngủ: số 16 + 4 + thanh tối đa 112 + 8 + tên 20 + tỷ lệ 16. */
export const STAGE_COLUMNS_HEIGHT = 176;
/** Cao tối đa của thanh giai đoạn ngủ. */
export const STAGE_BAR_MAX = 112;

export function stageBarHeight(minutes: number | null, maxMinutes: number, maxHeight = 112, minHeight = 4): number {
  if (minutes === null || !(minutes > 0) || !(maxMinutes > 0)) return 0;
  return round2(Math.max(minHeight, (minutes / maxMinutes) * maxHeight));
}

/** Cao một hàng vùng nhịp tim (vùng chạm 44). */
export const ZONE_ROW_HEIGHT = 44;

/** Phần thanh vùng trên rãnh, 0…1: phút / phút lớn nhất của năm vùng. */
export function zoneBarFraction(minutes: number, maxMinutes: number): number {
  if (!(minutes > 0) || !(maxMinutes > 0)) return 0;
  return Math.min(1, minutes / maxMinutes);
}

/** Tỷ lệ phần trăm làm tròn của `part` trên `total`; tổng không dương cho `null`. */
export function percentOf(part: number, total: number): number | null {
  if (!(total > 0) || !Number.isFinite(part)) return null;
  return Math.round((part / total) * 100);
}
