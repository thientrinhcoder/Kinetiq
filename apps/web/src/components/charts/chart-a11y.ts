import {
  energyBandOf,
  stressBandOf,
  type EnergyDay,
  type IntradaySeries,
  type MetricCode,
  type ScoreCalibration,
  type StressDay,
  type TrendResponse,
  type ZoneTime,
  trendHasBaseline,
} from "@kinetiq/contracts";
import { scoreBand } from "@/components/score/score-bands";
import {
  formatClock,
  formatNumber,
  metricFractionDigits,
  metricMinutes,
  paceSecondsPerKm,
  type MetricDisplaySpec,
} from "@/lib/format";
import { energyBandLabel, stressBandLabel, translateLabel } from "@/lib/metrics/labels";
import { TREND_BUCKET_NOUNS, trendRangePhrase } from "@/lib/metrics/trend-range";
import { cyclePhaseOn, formatDayMonth, formatDayMonthYear, formatTrendPeriod, gapsOfKind, type MinuteRange } from "./chart-geometry";

/*
 * Câu cho trình đọc màn hình của thư viện biểu đồ (docs/design/charts.md §1.4 và mục "Câu đọc" từng thành
 * phần). SVG luôn `aria-hidden`; nghĩa nằm ở các câu này. Đơn vị viết thành lời để VoiceOver tiếng Việt
 * không đánh vần (`58 mili giây`, `54 nhịp mỗi phút`); khoảng trống của ngày thiếu được đếm, không bỏ qua.
 */

const SPOKEN_UNITS: Readonly<Record<string, string>> = {
  ms: "mili giây",
  "nhịp/phút": "nhịp mỗi phút",
  "nhịp thở/phút": "nhịp thở mỗi phút",
  "bước/phút": "bước mỗi phút",
  "%": "phần trăm",
  "°C": "độ C",
  kg: "ki lô gam",
  km: "ki lô mét",
  m: "mét",
  cm: "xen ti mét",
  ml: "mi li lít",
  "ml/kg/phút": "mi li lít mỗi ki lô gam mỗi phút",
  kcal: "ki lô calo",
  W: "oát",
};

const FIXED_UNITS: Partial<Record<MetricDisplaySpec["format"], string>> = {
  ms: "ms",
  bpm: "nhịp/phút",
  brpm: "nhịp thở/phút",
  steps: "bước",
  kcal: "kcal",
  percent: "%",
  distance: "km",
};

/** Đơn vị đọc thành lời: `ms` → `mili giây`; đơn vị lạ có `/` đọc thành `mỗi`. */
export function spokenUnit(unit: string): string {
  return SPOKEN_UNITS[unit] ?? unit.replaceAll("/", " mỗi ");
}

/** `65` → `1 giờ 5 phút`, `45` → `45 phút`, `120` → `2 giờ`, `0` → `0 phút`. */
export function spokenDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

/** Đơn vị đọc của một mục danh mục, `null` khi không có. */
function spokenUnitOf(spec: MetricDisplaySpec): string | null {
  const unit = FIXED_UNITS[spec.format] ?? spec.unit;
  return unit ? spokenUnit(unit) : null;
}

/** Số không đơn vị theo số chữ số của mục danh mục: `14,2`, `8.432`. */
function spokenNumber(spec: MetricDisplaySpec, value: number): string {
  const shown = spec.format === "distance" ? value / 1000 : value;
  return formatNumber(shown, { fractionDigits: metricFractionDigits(spec) });
}

/** Giá trị đọc thành lời: `58 mili giây`, `1 giờ 5 phút`, `22:30`, `5 phút 32 giây mỗi ki lô mét`. */
export function spokenMetricValue(spec: MetricDisplaySpec, value: number): string {
  switch (spec.format) {
    case "duration":
      return spokenDuration(metricMinutes(spec, value));
    case "clock":
      return formatClock(value);
    case "pace": {
      const seconds = paceSecondsPerKm(value);
      if (seconds === null) return "không có dữ liệu";
      return `${Math.floor(seconds / 60)} phút ${seconds % 60} giây mỗi ki lô mét`;
    }
    default: {
      const unit = spokenUnitOf(spec);
      return unit ? `${spokenNumber(spec, value)} ${unit}` : spokenNumber(spec, value);
    }
  }
}

/** Chênh lệch đọc thành lời: `+4` → `tăng 4`, `−3` → `giảm 3`, thời lượng `giảm 42 phút`; làm tròn về 0 → `không chênh`. */
export function spokenDelta(spec: MetricDisplaySpec, delta: number): string {
  if (spec.format === "duration" || spec.format === "clock") {
    const minutes = Math.round(spec.format === "duration" ? metricMinutes(spec, delta) : delta);
    if (minutes === 0) return "không chênh";
    return `${minutes > 0 ? "tăng" : "giảm"} ${spokenDuration(Math.abs(minutes))}`;
  }
  const digits = metricFractionDigits(spec);
  const factor = 10 ** digits;
  const rounded = Math.round((spec.format === "distance" ? delta / 1000 : delta) * factor) / factor;
  if (rounded === 0) return "không chênh";
  return `${rounded > 0 ? "tăng" : "giảm"} ${formatNumber(Math.abs(rounded), { fractionDigits: digits })}`;
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Nhãn dải của một điểm đọc kèm số: `hồi phục tốt`, `mức Tối ưu`, `mức Thấp`, `mức Đang cạn`. */
export function spokenScoreBand(code: MetricCode, value: number): string | null {
  if (code === "recovery.score") {
    const band = scoreBand("recovery", value);
    return band ? lowerFirst(band.label) : null;
  }
  if (code === "sleep.score") {
    const band = scoreBand("sleep", value);
    return band ? `mức ${band.label}` : null;
  }
  if (code === "strain.day") {
    const band = scoreBand("strain", value);
    return band ? `mức ${band.label}` : null;
  }
  if (code === "stress.self_avg" || code === "stress.self_sleep_avg") return `mức ${stressBandLabel(stressBandOf(value))}`;
  if (code === "energy.self_wake" || code === "energy.self_bed" || code === "energy.self_min") {
    return `mức ${energyBandLabel(energyBandOf(value))}`;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------
// Xu hướng (§4.8)
// ---------------------------------------------------------------------------------------------------

export interface DescribeTrendInput {
  /** Tên ngắn trong câu: `HRV`, `Hồi phục`, `Cân nặng`. */
  name: string;
  code: MetricCode;
  spec: MetricDisplaySpec;
  trend: TrendResponse;
  /** Hiệu chỉnh nền cá nhân của màn (Spec §2.2), cho câu `Đang học cơ thể bạn`. */
  calibration?: ScoreCalibration | null;
  /** Ngày hôm nay `YYYY-MM-DD`; ngày `end` khác hôm nay thì câu ghi ngày thay cho `hôm nay`. */
  today?: string;
}

function learningProgress(calibration: ScoreCalibration | null | undefined, daysWithData: number) {
  const required = calibration?.daysRequired ?? 14;
  const collected = Math.min(required, calibration?.daysCollected ?? daysWithData);
  return { collected, required };
}

/**
 * `true` khi xu hướng đang ở giai đoạn học nền: mã có dải nền cá nhân, đã có số nhưng chưa có dải. Mã không
 * có dải nền (điểm Hồi phục, SpO2, bước chân…) luôn trả `baseline: null` nên không bao giờ là "đang học".
 */
export function isTrendLearning(trend: TrendResponse, calibration?: ScoreCalibration | null): boolean {
  // Gộp theo tuần trở lên thì API không trả nền dù đã học xong.
  if (trend.bucket !== undefined && trend.bucket !== "day" && trend.status === "ok") return false;
  if (trend.status === "ok") return trendHasBaseline(trend.metric) && trend.baseline === null;
  return trend.status === "no_data" && calibration?.stage === "learning";
}

/** Câu tóm tắt `sr-only` của biểu đồ xu hướng theo trạng thái. */
export function describeTrend({ name, code, spec, trend, calibration, today }: DescribeTrendInput): string {
  const { bucket } = trend;
  const grouped = bucket !== undefined && bucket !== "day";
  const noun = TREND_BUCKET_NOUNS[bucket ?? "day"];
  const head = `Xu hướng ${name} ${trendRangePhrase(trend.range)}${grouped ? ` theo ${noun}` : ""}`;
  if (trend.status === "unsupported") return `${name}: thiết bị không hỗ trợ.`;
  const values = trend.points.flatMap((p) => (p.value === null ? [] : [p.value]));
  const missing = trend.points.length - values.length;
  if (trend.status === "no_data") {
    if (calibration?.stage === "learning") {
      const days = learningProgress(calibration, 0);
      return `${head}: chưa có điểm. Đang học cơ thể bạn, đã có ${days.collected} trên ${days.required} ngày.`;
    }
    return `${head}: chưa có dữ liệu.`;
  }
  const first = trend.points[0];
  const last = trend.points[trend.points.length - 1];
  const endIsToday = today === undefined || today === trend.end;
  const endWord = endIsToday ? "hôm nay" : `ngày ${formatDayMonth(trend.end)}`;
  const lastValue = last?.value ?? null;
  const lastText =
    lastValue === null
      ? `${endWord} không có dữ liệu`
      : [`${endWord} ${spokenMetricValue(spec, lastValue)}`, spokenScoreBand(code, lastValue)].filter(Boolean).join(", ");

  if (grouped && first && last) {
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const lastPeriod = formatTrendPeriod(last.date, bucket);
    return [
      `${head}, từ ${formatDayMonthYear(trend.from ?? first.date)} tới ${formatDayMonthYear(trend.end)}.`,
      `Trung bình các ${noun} ${spokenMetricValue(spec, avg)}, ${lowerFirst(lastPeriod)} ${
        lastValue === null ? "không có dữ liệu" : spokenMetricValue(spec, lastValue)
      }.`,
      ...(missing > 0 ? [`${missing} ${noun} không có dữ liệu.`] : []),
    ].join(" ");
  }

  if (trend.baseline === null) {
    const days = learningProgress(calibration, values.length);
    const sentences = [
      `${head}, có ${values.length} ngày dữ liệu, ${lastText}.`,
      `Đang học cơ thể bạn, đã có ${days.collected} trên ${days.required} ngày, chưa có dải nền.`,
    ];
    return sentences.join(" ");
  }

  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const deltaText =
    lastValue === null ? "" : `, ${spokenDelta(spec, lastValue - trend.baseline.mean)} so với nền`;
  const unit = spec.format === "duration" ? null : spokenUnitOf(spec);
  const baselineRange =
    spec.format === "duration" || spec.format === "clock"
      ? `từ ${spokenMetricValue(spec, trend.baseline.low)} tới ${spokenMetricValue(spec, trend.baseline.high)}`
      : `từ ${spokenNumber(spec, trend.baseline.low)} tới ${spokenNumber(spec, trend.baseline.high)}${unit ? ` ${unit}` : ""}`;
  const sentences = [
    `${head}, từ ${formatDayMonth(first?.date ?? trend.end)} tới ${formatDayMonth(trend.end)}.`,
    `Trung bình ${spokenMetricValue(spec, avg)}, ${lastText}${deltaText}.`,
    `Nền của bạn ${baselineRange}.`,
  ];
  if (missing > 0) sentences.push(`${missing} ngày không có dữ liệu.`);
  for (const phase of trend.cycle ?? []) {
    sentences.push(
      `Giai đoạn ${lowerFirst(translateLabel("cycle.phase", phase.phase))} từ ${formatDayMonth(phase.start)} tới ${formatDayMonth(phase.end)}.`,
    );
  }
  return sentences.join(" ");
}

/** `aria-valuetext` của lớp phủ: `Thứ Năm, 26/11: 61 mili giây, tăng 7 so với nền`; ngày thiếu `không có dữ liệu`. */
export function trendPointValueText(
  spec: MetricDisplaySpec,
  point: TrendResponse["points"][number],
  trend: Pick<TrendResponse, "baseline" | "cycle" | "bucket">,
): string {
  const day = formatTrendPeriod(point.date, trend.bucket);
  if (trend.bucket !== undefined && trend.bucket !== "day") {
    if (point.value === null) return `${day}: không có dữ liệu`;
    return `${day}: trung bình ${spokenMetricValue(spec, point.value)}, ${point.daysWithData ?? 0} ngày có số`;
  }
  const phase = cyclePhaseOn(trend.cycle, point.date);
  const phaseText = phase ? `, giai đoạn ${lowerFirst(translateLabel("cycle.phase", phase.phase))}` : "";
  if (point.value === null) return `${day}: không có dữ liệu${phaseText}`;
  const delta = trend.baseline ? `, ${spokenDelta(spec, point.value - trend.baseline.mean)} so với nền` : "";
  return `${day}: ${spokenMetricValue(spec, point.value)}${delta}${phaseText}`;
}

// ---------------------------------------------------------------------------------------------------
// Trong ngày (§5)
// ---------------------------------------------------------------------------------------------------

const rangesText = (ranges: ReadonlyArray<MinuteRange>) =>
  ranges.map((r) => `từ ${formatClock(r.startMin)} tới ${formatClock(r.endMin)}`).join(" và ");

const STRESS_DURATION_ORDER = [
  ["rest", "Nghỉ"],
  ["low", "Thấp"],
  ["medium", "Vừa"],
  ["high", "Cao"],
  ["activity", "Vận động"],
  ["unmeasured", "Không đo"],
] as const;

/** Câu tóm tắt Căng thẳng một ngày (§5.3, §5.6). */
export function describeStressDay(day: StressDay): string {
  const date = formatDayMonthYear(day.date);
  if (day.avg === null || day.series.length === 0) return `Căng thẳng ngày ${date}: chưa có dữ liệu.`;
  const band = stressBandLabel(stressBandOf(day.avg));
  const maxText = day.max === null ? "" : `; cao nhất ${formatNumber(day.max)}`;
  const sleepText = day.sleepAvg === null ? "" : `; khi ngủ ${formatNumber(day.sleepAvg)}`;
  const durations = STRESS_DURATION_ORDER.map(([key, label]) => `${label} ${spokenDuration(day.durations[key] / 60)}`).join(", ");
  const sentences = [
    `Căng thẳng ngày ${date}, ước tính từ nhịp tim.`,
    `Trung bình ${formatNumber(day.avg)}, mức ${band}${maxText}${sleepText}.`,
    `${durations}.`,
  ];
  const activity = gapsOfKind(day.gaps, "activity");
  if (activity.length > 0) sentences.push(`Vận động ${rangesText(activity)}.`);
  if (day.lowWear) {
    sentences.push(`Thiếu dữ liệu đeo: đồng hồ đo được ${formatNumber(day.coveragePct)} phần trăm thời gian thức.`);
    const unmeasured = gapsOfKind(day.gaps, "unmeasured");
    if (unmeasured.length > 0) sentences.push(`Không đo ${rangesText(unmeasured)}.`);
  }
  if (day.calibration.stage === "learning") {
    sentences.push(`Đang học cơ thể bạn, đã có ${day.calibration.daysCollected} trên ${day.calibration.daysRequired} ngày.`);
  }
  return sentences.join(" ");
}

/**
 * Tiến độ hiệu chỉnh Năng lượng để hiện: ngày đang xem tính là một ngày (`daysCollected + 1`, chặn ở
 * `daysRequired`), nên ngày thứ hai hiện `2/3` như docs/design/charts.md §5.4.
 */
export function energyCalibrationProgress(calibration: EnergyDay["calibration"]): { day: number; required: number } {
  return { day: Math.min(calibration.daysRequired, calibration.daysCollected + 1), required: calibration.daysRequired };
}

/** Câu tóm tắt Năng lượng một ngày (§5.4). */
export function describeEnergyDay(day: EnergyDay): string {
  const date = formatDayMonthYear(day.date);
  if (day.current === null || day.series.length === 0) return `Năng lượng ngày ${date}: chưa có dữ liệu.`;
  const parts = [
    day.atWake === null ? null : `lúc dậy ${formatNumber(day.atWake)}`,
    day.min === null ? null : `thấp nhất ${formatNumber(day.min)}`,
    `hiện tại ${formatNumber(day.current)}, mức ${energyBandLabel(energyBandOf(day.current))}`,
  ].filter(Boolean);
  const sentences = [`Năng lượng ngày ${date}: ${parts.join(", ")}.`];
  if (day.charged !== null && day.drained !== null) {
    sentences.push(`Nạp ${formatNumber(day.charged)}, tiêu ${formatNumber(day.drained)}.`);
  }
  if (day.calibration.stage === "calibrating") {
    const { day: n, required } = energyCalibrationProgress(day.calibration);
    sentences.push(`Đang hiệu chỉnh, ngày ${n} trên ${required}.`);
  }
  return sentences.join(" ");
}

/** Câu tóm tắt một chuỗi Garmin trong ngày: `Nhịp tim trong ngày 01/12/2026: thấp nhất 48, cao nhất 171 nhịp mỗi phút.` */
export function describeDaySeries(name: string, spec: MetricDisplaySpec, date: string, series: IntradaySeries): string {
  const values = series.flatMap(([, v]) => (v === null ? [] : [v]));
  const day = formatDayMonthYear(date);
  if (values.length === 0) return `${name} ngày ${day}: chưa có dữ liệu.`;
  const unit = spokenUnitOf(spec);
  const max = `${spokenNumber(spec, Math.max(...values))}${unit ? ` ${unit}` : ""}`;
  return `${name} ngày ${day}: thấp nhất ${spokenNumber(spec, Math.min(...values))}, cao nhất ${max}.`;
}

// ---------------------------------------------------------------------------------------------------
// Giai đoạn ngủ (§6) và vùng nhịp tim (§7)
// ---------------------------------------------------------------------------------------------------

export interface SleepStageSummary {
  key: "deep" | "light" | "rem" | "awake";
  label: string;
  minutes: number | null;
  /** Tỷ lệ thời gian ngủ, phần trăm làm tròn; Thức không có. */
  pct: number | null;
}

/** Câu đọc một cột: `Sâu, 1 giờ 5 phút, 18 phần trăm thời gian ngủ`; thiếu: `REM, không có dữ liệu`. */
export function stageButtonLabel(stage: SleepStageSummary): string {
  if (stage.minutes === null) return `${stage.label}, không có dữ liệu`;
  const pct = stage.pct === null ? "" : `, ${stage.pct} phần trăm thời gian ngủ`;
  return `${stage.label}, ${spokenDuration(stage.minutes)}${pct}`;
}

/** Câu tóm tắt cột giai đoạn ngủ (§6). `date` là ngày thức dậy; đêm là `date − 1` tới `date`. */
export function describeSleepStages(input: {
  nightOf: string;
  date: string;
  startMin: number | null;
  endMin: number | null;
  stages: ReadonlyArray<SleepStageSummary>;
}): string {
  const asleepStages = input.stages.filter((s) => s.key !== "awake");
  if (input.stages.every((s) => s.minutes === null)) return "Giai đoạn ngủ: chưa có dữ liệu đêm qua.";
  const window =
    input.startMin !== null && input.endMin !== null
      ? `, từ ${formatClock(input.startMin)} tới ${formatClock(input.endMin)}`
      : "";
  const asleep = asleepStages.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
  const listed = asleepStages
    .map((s) => (s.minutes === null ? `${s.label}: không có dữ liệu` : `${s.label} ${spokenDuration(s.minutes)}`))
    .join(", ");
  const awake = input.stages.find((s) => s.key === "awake");
  const sentences = [
    `Giai đoạn ngủ đêm ${formatDayMonth(input.nightOf)} tới ${formatDayMonth(input.date)}${window}.`,
    `Ngủ ${spokenDuration(asleep)}: ${listed}.`,
  ];
  if (awake) sentences.push(awake.minutes === null ? "Thức: không có dữ liệu." : `Thức ${spokenDuration(awake.minutes)}.`);
  return sentences.join(" ");
}

/** Tên năm vùng nhịp tim theo Spec §8. */
export const HR_ZONE_NAMES = ["Hồi phục chủ động", "Nền hiếu khí", "Tempo", "Ngưỡng", "Tối đa"] as const;

export type ZoneKind = "hr" | "power";

/** Câu đọc một hàng: `Vùng 2, 24 phút, nền hiếu khí`. */
export function zoneRowLabel(kind: ZoneKind, zone: ZoneTime): string {
  const name = kind === "hr" ? `, ${lowerFirst(HR_ZONE_NAMES[zone.zone - 1] ?? "")}` : "";
  return `Vùng ${zone.zone}, ${spokenDuration(zone.minutes)}${name}`;
}

/** Câu tóm tắt thanh vùng (§7). */
export function describeZones(kind: ZoneKind, zones: ReadonlyArray<ZoneTime>): string {
  const total = zones.reduce((sum, z) => sum + z.minutes, 0);
  const what = kind === "hr" ? "vùng nhịp tim" : "vùng công suất";
  const listed = zones.map((z) => `Vùng ${z.zone} ${spokenDuration(z.minutes)}`).join(", ");
  return `Thời gian theo ${what}, tổng ${spokenDuration(total)}: ${listed}.`;
}
