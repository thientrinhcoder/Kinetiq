import { DEFAULT_TIMEZONE } from "../common.js";
import { buildScreenMetrics, buildScreenSeries, type MetricInput } from "../metric-builders.js";
import { MetricCatalogResponseSchema, metricCatalogItems, type IntradaySeries, type MetricCode } from "../metric-catalog.js";
import {
  BodyScreenResponseSchema,
  FitnessScreenResponseSchema,
  RecoveryScreenResponseSchema,
  SleepScreenResponseSchema,
  StrainScreenResponseSchema,
  StressScreenResponseSchema,
  TrendResponseSchema,
  type MetricBaseline,
  type MetricScreenResponseMap,
  type TrendRange,
  type TrendResponse,
} from "../metrics.js";
import type { ScoreCalibration } from "../score-common.js";
import type { EnergyDay, StressDay } from "../derived.js";
import { energyDayCalibratingFixture, energyDayTestVectorFixture, intradaySeries, stressDayFullFixture, stressDayLearningFixture } from "./derived.js";
import { todayReadyFixture } from "./today.js";

// Phản hồi màn Chỉ số ngày 01/12/2026 cho người dùng ẩn danh. Ca: đầy đủ (Fenix và Cirqa), không có dữ
// liệu, đang học 5/14 ngày, tài khoản chỉ có Cirqa (không có VO2 max, cân nặng, chu kỳ). Trường gói
// Personal không có luôn `unsupported` theo `METRIC_CATALOG`.

export const metricCatalogFixture = MetricCatalogResponseSchema.parse({ metrics: metricCatalogItems() });

/** Nền đối xứng `mean ± sd` (dải `low`…`high`). */
const sym = (mean: number, sd: number): MetricBaseline => ({ mean, sd, low: mean - sd, high: mean + sd });

/** Nền HRV tính trên thang log nên không đối xứng quanh tâm (thấp gần tâm hơn cao). */
const HRV_BASELINE: MetricBaseline = { mean: 54, sd: 6, low: 48.6, high: 60.1 };

const DATE = "2026-12-01";
const FULL: ScoreCalibration = { stage: "full", daysCollected: 14, daysRequired: 14 };
const LEARNING: ScoreCalibration = { stage: "learning", daysCollected: 5, daysRequired: 14 };
const UPDATED_AT = "2026-12-01T14:02:00+07:00";
const base = { date: DATE, timezone: DEFAULT_TIMEZONE };

// Giấc ngủ: 23:30–06:10, ngủ 6g12p, ngủ sâu 1g05p (chạm cột hiện "Sâu · 1g05p"). Mốc giờ tính phút từ
// 00:00 ngày 01/12: đêm trước (đi ngủ −30, dậy 370, điểm giữa 170, khung tối ưu −20…420) và đêm nay (giờ
// nên đi ngủ 1350, khung Garmin 1320…1380).

const sleepFullValues: Partial<Record<MetricCode, MetricInput>> = {
  "sleep.score": 84,
  "sleep.need": 450,
  "sleep.debt": 25,
  "sleep.efficiency": 93,
  "sleep.consistency": 86,
  "sleep.restorative_pct": 43.7,
  "sleep.bedtime_recommended": 1350,
  "sleep.start": -30,
  "sleep.end": 370,
  "sleep.asleep": { value: 372, baseline: sym(414, 28) },
  "sleep.stage.deep": 65,
  "sleep.stage.light": 210,
  "sleep.stage.rem": 97,
  "sleep.stage.awake": 28,
  "sleep.unmeasurable": 0,
  "sleep.awake_count": 3,
  "sleep.hr_avg": 52,
  "sleep.resp_avg": { value: 14.2, baseline: sym(14.0, 0.6) },
  "sleep.resp_min": 11.5,
  "sleep.resp_max": 18,
  "sleep.spo2_avg": 95,
  "sleep.spo2_min": 89,
  "sleep.spo2_max": 99,
  "sleep.spo2_hr_avg": 53,
  "sleep.stress_avg": 14,
  "sleep.breathing_disruption": { text: "NONE" },
  "sleep.vendor_score": 82,
  "sleep.stage_pct.deep": 17.5,
  "sleep.stage_pct.light": 56.4,
  "sleep.stage_pct.rem": 26.1,
  "sleep_need.vendor_baseline": 480,
  "sleep_need.vendor_actual": 490,
  "sleep_need.vendor_next": 470,
  "sleep.vendor_bedtime_window": { range: { low: 1320, high: 1380 } },
  // Garmin trả khung tối ưu của đêm vừa ngủ (âm là tối hôm trước): 23:40–07:00.
  "circadian.optimal_window": { range: { low: -20, high: 420 } },
  "circadian.last_midpoint": 170,
  "circadian.alignment_status": { text: "ALIGNED" },
  "nap.total": 25,
};

export const sleepScreenFullFixture = SleepScreenResponseSchema.parse({
  screen: "sleep",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("sleep", sleepFullValues),
  series: buildScreenSeries("sleep", {}),
  naps: [{ startAt: "2026-12-01T12:40:00+07:00", endAt: "2026-12-01T13:05:00+07:00", durationMin: 25, source: "DEVICE" }],
});

/** Đêm không đeo khi ngủ: mọi chỉ số `no_data`, hypnogram vẫn `unsupported`. */
export const sleepScreenNoDataFixture = SleepScreenResponseSchema.parse({
  screen: "sleep",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("sleep", {}),
  series: buildScreenSeries("sleep", {}),
  naps: [],
});

/** Người mới 5/14 ngày: có số đo Garmin, chưa có điểm Giấc ngủ, nợ ngủ và nền cá nhân. */
export const sleepScreenLearningFixture = SleepScreenResponseSchema.parse({
  screen: "sleep",
  ...base,
  calibration: LEARNING,
  updatedAt: "2026-12-01T07:15:00+07:00",
  metrics: buildScreenMetrics("sleep", {
    ...sleepFullValues,
    "sleep.score": { status: "no_data" },
    "sleep.debt": { status: "no_data" },
    "sleep.consistency": { status: "no_data" },
    "sleep.asleep": 365,
    "sleep.resp_avg": 14.6,
  }),
  series: buildScreenSeries("sleep", {}),
  naps: [],
});

// Hồi phục

const hrvNight: IntradaySeries = intradaySeries(-30, 370, 5, (m) => Math.round(58 + 9 * Math.sin((m + 30) / 60)));
const spo2Hourly: IntradaySeries = intradaySeries(0, 840, 60, (m) => (m < 360 ? 95 : 97));

const recoveryFullValues: Partial<Record<MetricCode, MetricInput>> = {
  "recovery.score": 72,
  "hrv.night_avg": { value: 58, baseline: HRV_BASELINE },
  "hrv.night_5min_high": 81,
  "hrv.vendor_weekly_avg": 55,
  "hrv.vendor_baseline": { range: { low: 48, high: 63 } },
  "hrv.vendor_status": { text: "BALANCED" },
  "hr.resting": { value: 54, baseline: sym(56, 2.5) },
  "hr.resting_7d": 55,
  "spo2.day_avg": 96,
  "spo2.day_min": 90,
  "spo2.latest": 97,
  "spo2.sleep_avg": 95,
  "spo2.avg_7d": 96,
  "resp.day_avg": 15.1,
  "resp.day_min": 10.2,
  "resp.day_max": 22.4,
};

export const recoveryScreenFullFixture = RecoveryScreenResponseSchema.parse({
  screen: "recovery",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("recovery", recoveryFullValues),
  series: buildScreenSeries("recovery", { "hrv.night_series": hrvNight, "spo2.hourly": spo2Hourly }),
  alerts: [],
  abnormalHr: { thresholdBpm: 120, events: [] },
});

/**
 * Cảnh báo `hrv_low_streak` 53 → 51 → 49 ms đang bật. Nền HRV trên thang ln: tâm 58 ms, σ 0,08 (sàn σ), dải
 * 53,5–62,8 ms; cả ba đêm có z ≤ −1,0 (ngưỡng 53,54 ms) nên cảnh báo bật đúng luật chuỗi 3 đêm.
 */
export const recoveryScreenAlertFixture = RecoveryScreenResponseSchema.parse({
  ...recoveryScreenFullFixture,
  metrics: buildScreenMetrics("recovery", {
    ...recoveryFullValues,
    "recovery.score": 49,
    "hrv.night_avg": { value: 49, baseline: { mean: 58, sd: 4.645, low: 53.54, high: 62.83 } },
    "hrv.vendor_status": { text: "UNBALANCED" },
  }),
  alerts: [{ code: "hrv_low_streak", series: [53, 51, 49], unit: "ms", baseline: 58 }],
});

export const recoveryScreenNoDataFixture = RecoveryScreenResponseSchema.parse({
  screen: "recovery",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("recovery", {}),
  series: buildScreenSeries("recovery", {}),
  alerts: [],
  abnormalHr: { thresholdBpm: null, events: [] },
});

/** Người mới 5/14 ngày: chưa có điểm Hồi phục và nền, vẫn có số đo đêm qua. */
export const recoveryScreenLearningFixture = RecoveryScreenResponseSchema.parse({
  screen: "recovery",
  ...base,
  calibration: LEARNING,
  updatedAt: "2026-12-01T07:15:00+07:00",
  metrics: buildScreenMetrics("recovery", {
    ...recoveryFullValues,
    "recovery.score": { status: "no_data" },
    "hrv.night_avg": 41,
    "hr.resting": 63,
  }),
  series: buildScreenSeries("recovery", { "hrv.night_series": hrvNight }),
  alerts: [],
  abnormalHr: { thresholdBpm: 120, events: [] },
});

// Strain

const hrDay: IntradaySeries = intradaySeries(0, 1440, 30, (m) => {
  if (m >= 360 && m < 420) return 152;
  if (m >= 1050 && m < 1110) return 128;
  // Thấp nhất 48 lúc ngủ sâu, cao nhất 171 ở buổi chạy (khớp `hr.min`, `hr.max` bên dưới).
  if (m === 240) return 48;
  if (m === 1080) return 171;
  return m < 370 ? 50 : 72;
});

const strainFullValues: Partial<Record<MetricCode, MetricInput>> = {
  "strain.day": { value: 12.4, baseline: sym(10.8, 2.6) },
  "strain.target": { range: { low: 11.1, high: 14.1 } },
  "load.acute": 86,
  "load.chronic": 79,
  "load.acwr": 1.09,
  "hr.min": 48,
  "hr.max": 171,
  "activity_day.intensity_min.moderate": 34,
  "activity_day.intensity_min.vigorous": 28,
  "activity_day.intensity_min.goal": 150,
};

const strainActivities = todayReadyFixture.activities;
/**
 * Thời gian ở từng vùng nhịp tim trong ngày: Vùng 2 `32p`, tổng `1g25p` như thiết kế màn Strain. Lớn hơn
 * tổng hai buổi (`activityRunFixture` 42p, `activityStrengthFixture` 35p) vì tính cả phút ở vùng nhịp tim
 * ngoài hai buổi đã ghi.
 */
const strainZones = [
  { zone: 1, minutes: 15 },
  { zone: 2, minutes: 32 },
  { zone: 3, minutes: 22 },
  { zone: 4, minutes: 13 },
  { zone: 5, minutes: 3 },
];

export const strainScreenFullFixture = StrainScreenResponseSchema.parse({
  screen: "strain",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("strain", strainFullValues),
  series: buildScreenSeries("strain", { "hr.series": hrDay }),
  activities: strainActivities,
  hrZones: strainZones,
});

export const strainScreenNoDataFixture = StrainScreenResponseSchema.parse({
  screen: "strain",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("strain", {}),
  series: buildScreenSeries("strain", {}),
  activities: [],
  hrZones: null,
});

/** Người mới 5/14 ngày: có Strain ngày, chưa đủ 28 ngày nên chưa có tải 28 ngày và tỷ lệ 7/28. */
export const strainScreenLearningFixture = StrainScreenResponseSchema.parse({
  screen: "strain",
  ...base,
  calibration: LEARNING,
  updatedAt: "2026-12-01T07:15:00+07:00",
  metrics: buildScreenMetrics("strain", {
    ...strainFullValues,
    "strain.day": 8.7,
    "strain.target": { status: "no_data" },
    "load.acute": 41,
    "load.chronic": { status: "no_data" },
    "load.acwr": { status: "no_data" },
  }),
  series: buildScreenSeries("strain", { "hr.series": hrDay }),
  activities: [],
  hrZones: null,
});

// Stress và năng lượng

/** Số tự tính của màn Stress lấy từ chính `stressDay`; thời lượng giây như `StressDurations`. */
const stressSelfValues = (day: StressDay): Partial<Record<MetricCode, MetricInput>> => ({
  "stress.self_avg": { value: day.avg, baseline: sym(31, 6) },
  "stress.self_max": day.max,
  "stress.self_sleep_avg": day.sleepAvg,
  "stress.self_duration.rest": day.durations.rest,
  "stress.self_duration.low": day.durations.low,
  "stress.self_duration.medium": day.durations.medium,
  "stress.self_duration.high": day.durations.high,
  "stress.self_duration.activity": day.durations.activity,
  "stress.self_duration.unmeasured": day.durations.unmeasured,
  "stress.self_coverage": day.coveragePct,
});

/** Số Năng lượng tự tính của màn Stress lấy từ chính `energyDay` (cùng cửa sổ Năng lượng). */
const energySelfValues = (day: EnergyDay): Partial<Record<MetricCode, MetricInput>> => ({
  "energy.self_wake": day.atWake,
  "energy.self_bed": day.atBed,
  "energy.self_min": day.min,
  "energy.self_charged": day.charged,
  "energy.self_drained": day.drained,
});

const bodyBatterySeries: IntradaySeries = [
  [0, 52],
  [240, 78],
  [480, 92],
  [720, 70],
  [960, 51],
  [1200, 41],
];

const stressGarminValues: Partial<Record<MetricCode, MetricInput>> = {
  "stress.avg": 32,
  "stress.max": 88,
  "stress.duration.rest": 24720,
  "stress.duration.low": 11160,
  "stress.duration.medium": 5520,
  "stress.duration.high": 1680,
  "stress.duration.activity": 4620,
  "stress.duration.uncategorized": 3840,
  "stress.qualifier": { text: "BALANCED" },
  "energy.vendor_max": 92,
  "energy.vendor_min": 24,
  "energy.vendor_latest": 41,
  "energy.vendor_charged": 63,
  "energy.vendor_drained": 68,
};

export const stressScreenFullFixture = StressScreenResponseSchema.parse({
  screen: "stress",
  ...base,
  calibration: FULL,
  updatedAt: "2026-12-01T23:05:00+07:00",
  metrics: buildScreenMetrics("stress", { ...stressGarminValues, ...stressSelfValues(stressDayFullFixture), ...energySelfValues(energyDayTestVectorFixture) }),
  series: buildScreenSeries("stress", { "energy.vendor_series": bodyBatterySeries }),
  stressDay: stressDayFullFixture,
  energyDay: energyDayTestVectorFixture,
  bodyBatteryEvents: [
    { type: "SLEEP", startAt: "2026-11-30T23:00:00+07:00", durationMin: 432, impact: 62 },
    { type: "ACTIVITY", startAt: "2026-12-01T06:12:00+07:00", durationMin: 42, impact: -11 },
    { type: "ACTIVITY", startAt: "2026-12-01T17:45:00+07:00", durationMin: 35, impact: -8 },
  ],
});

export const stressScreenNoDataFixture = StressScreenResponseSchema.parse({
  screen: "stress",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("stress", {}),
  series: buildScreenSeries("stress", {}),
  stressDay: null,
  energyDay: null,
  bodyBatteryEvents: [],
});

/** Người mới: Căng thẳng `Tạm tính` (nhịp nghỉ hồ sơ), Năng lượng `Đang hiệu chỉnh` ngày thứ hai. */
export const stressScreenLearningFixture = StressScreenResponseSchema.parse({
  screen: "stress",
  ...base,
  calibration: LEARNING,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("stress", {
    ...stressGarminValues,
    ...stressSelfValues(stressDayLearningFixture),
    // Đang học: chưa có nền cá nhân cho Căng thẳng.
    "stress.self_avg": stressDayLearningFixture.avg,
    ...energySelfValues(energyDayCalibratingFixture),
  }),
  series: buildScreenSeries("stress", { "energy.vendor_series": bodyBatterySeries }),
  stressDay: stressDayLearningFixture,
  energyDay: energyDayCalibratingFixture,
  bodyBatteryEvents: [],
});

// Thể lực

const fitnessFullValues: Partial<Record<MetricCode, MetricInput>> = {
  "fitness.vo2max": 48.6,
  "fitness.vendor_age": 34,
  "zones.hr_max": 184,
  "zones.hr_rest": 54,
  "zones.lthr": 166,
  "zones.method": { text: "LACTATE_THRESHOLD" },
};

export const fitnessScreenFullFixture = FitnessScreenResponseSchema.parse({
  screen: "fitness",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("fitness", fitnessFullValues),
  series: buildScreenSeries("fitness", {}),
  hrZoneFloors: [110, 129, 147, 160, 170],
  fitnessAgeComponents: { bmi: 22.4, restingHr: 54, vigorousDaysAvg: 3.1, vigorousMinutesAvg: 142 },
});

/**
 * Tài khoản chỉ đeo Cirqa: không có buổi chạy ngoài trời nên chưa từng có VO2 max, trả `unsupported`
 * (mã Garmin chưa từng có giá trị); Endurance, Hill vẫn `unsupported` theo danh mục.
 */
export const fitnessScreenCirqaFixture = FitnessScreenResponseSchema.parse({
  screen: "fitness",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("fitness", { ...fitnessFullValues, "fitness.vo2max": { status: "unsupported" }, "fitness.vendor_age": 38 }),
  series: buildScreenSeries("fitness", {}),
  hrZoneFloors: [110, 129, 147, 160, 170],
  fitnessAgeComponents: { bmi: 23.1, restingHr: 58, vigorousDaysAvg: 1.4, vigorousMinutesAvg: 46 },
});

export const fitnessScreenNoDataFixture = FitnessScreenResponseSchema.parse({
  screen: "fitness",
  ...base,
  calibration: FULL,
  updatedAt: null,
  metrics: buildScreenMetrics("fitness", {}),
  series: buildScreenSeries("fitness", {}),
  hrZoneFloors: null,
  fitnessAgeComponents: null,
});

// Sinh hoạt và cơ thể: bước chân hiển thị `8.432 bước`.

const activityDayValues: Partial<Record<MetricCode, MetricInput>> = {
  "activity_day.steps": { value: 8432, baseline: sym(7650, 1900) },
  "activity_day.steps_goal": 8000,
  "activity_day.distance": 6120,
  "activity_day.floors_up": 9,
  "activity_day.floors_down": 7,
  "activity_day.kcal_active": 612,
  "activity_day.kcal_resting": 1655,
  "activity_day.kcal_total": 2267,
  "nutrition.water_ml": 1750,
  "nutrition.water_goal_ml": 2450,
};

/** Tài khoản có cân Garmin Index và theo dõi chu kỳ. */
export const bodyScreenFullFixture = BodyScreenResponseSchema.parse({
  screen: "body",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("body", {
    ...activityDayValues,
    "body.weight": 58.4,
    "body.bmi": 21.7,
    "body.fat_pct": 24.6,
    "body.muscle": 41.2,
    "body.bone": 2.4,
    "body.water_pct": 53.8,
    "body.visceral_fat": 4,
    "body.metabolic_age": 29,
    "body.weight_goal": 57,
    "cycle.phase": { text: "follicular" },
  }),
  series: buildScreenSeries("body", {}),
  // Cân Garmin ngày 30/11 có cân nặng và BMI; lần khám tự nhập 28/11 có thành phần cơ thể.
  bodySources: [
    { code: "body.weight", source: "garmin", measureDate: "2026-11-30" },
    { code: "body.bmi", source: "garmin", measureDate: "2026-11-30" },
    ...(["body.fat_pct", "body.muscle", "body.bone", "body.water_pct", "body.visceral_fat", "body.metabolic_age"] as const).map(
      (code) => ({ code, source: "manual" as const, measureDate: "2026-11-28" }),
    ),
  ],
});

/**
 * Tài khoản chỉ đeo Cirqa, chưa ghi cân nặng, không theo dõi chu kỳ (Garmin trả 204): mọi mã `body.*`
 * nguồn Garmin và `cycle.phase` chưa từng có giá trị nên trả `unsupported`.
 */
const neverSeenBodyValues: Partial<Record<MetricCode, MetricInput>> = Object.fromEntries(
  (["body.weight", "body.bmi", "body.fat_pct", "body.muscle", "body.bone", "body.water_pct", "body.visceral_fat", "body.metabolic_age", "body.weight_goal", "cycle.phase"] as const).map(
    (code) => [code, { status: "unsupported" }],
  ),
);

export const bodyScreenCirqaFixture = BodyScreenResponseSchema.parse({
  screen: "body",
  ...base,
  calibration: FULL,
  updatedAt: UPDATED_AT,
  metrics: buildScreenMetrics("body", { ...activityDayValues, ...neverSeenBodyValues }),
  series: buildScreenSeries("body", {}),
  bodySources: [],
});

export const bodyScreenNoDataFixture = BodyScreenResponseSchema.parse({
  screen: "body",
  ...base,
  calibration: FULL,
  updatedAt: null,
  metrics: buildScreenMetrics("body", {}),
  series: buildScreenSeries("body", {}),
  bodySources: [],
});

/** Ca đầy đủ của từng màn. */
export const metricScreenFullFixtures: MetricScreenResponseMap = {
  sleep: sleepScreenFullFixture,
  strain: strainScreenFullFixture,
  recovery: recoveryScreenFullFixture,
  stress: stressScreenFullFixture,
  fitness: fitnessScreenFullFixture,
  body: bodyScreenFullFixture,
};

/** Ca không có dữ liệu của từng màn. */
export const metricScreenNoDataFixtures: MetricScreenResponseMap = {
  sleep: sleepScreenNoDataFixture,
  strain: strainScreenNoDataFixture,
  recovery: recoveryScreenNoDataFixture,
  stress: stressScreenNoDataFixture,
  fitness: fitnessScreenNoDataFixture,
  body: bodyScreenNoDataFixture,
};

/** Ca đang học 5/14 ngày; màn không có biến thể riêng dùng ca đầy đủ. */
export const metricScreenLearningFixtures: MetricScreenResponseMap = {
  ...metricScreenFullFixtures,
  sleep: sleepScreenLearningFixture,
  strain: strainScreenLearningFixture,
  recovery: recoveryScreenLearningFixture,
  stress: stressScreenLearningFixture,
};

/** Ca tài khoản chỉ có Cirqa; màn không có biến thể riêng dùng ca đầy đủ. */
export const metricScreenCirqaFixtures: MetricScreenResponseMap = {
  ...metricScreenFullFixtures,
  fitness: fitnessScreenCirqaFixture,
  body: bodyScreenCirqaFixture,
};

// Xu hướng, cửa sổ kết thúc 01/12/2026.

const DAY_MS = 86_400_000;

/** Điểm xu hướng `values.length` ngày liên tiếp kết thúc ở `end`. */
export function trendPoints(end: string, values: ReadonlyArray<number | null>): TrendResponse["points"] {
  const endMs = Date.parse(`${end}T00:00:00Z`);
  return values.map((value, i) => ({
    date: new Date(endMs - (values.length - 1 - i) * DAY_MS).toISOString().slice(0, 10),
    value,
  }));
}

/** Xu hướng trống (`no_data`) cho một chỉ số và cửa sổ bất kỳ. */
export function emptyTrend(metric: TrendResponse["metric"], range: TrendRange, end: string): TrendResponse {
  if (range === "all" || range === 365) {
    return TrendResponseSchema.parse({
      metric,
      range,
      end,
      bucket: "week",
      from: end,
      status: "no_data",
      points: [],
      baseline: null,
    });
  }
  return TrendResponseSchema.parse({
    metric,
    range,
    end,
    status: "no_data",
    points: trendPoints(end, Array.from({ length: range }, () => null)),
    baseline: null,
  });
}

/** HRV đêm 30 ngày, ba đêm không đeo (để trống, không nối liền), dải nền 54 ± 6 ms. */
export const trendHrv30Fixture = TrendResponseSchema.parse({
  metric: "hrv.night_avg",
  range: 30,
  end: DATE,
  status: "ok",
  points: trendPoints(DATE, [
    52, 55, 57, null, 54, 51, 49, 53, 56, 58, 60, 57, null, 55, 54, 52, 50, 53, 55, 57, 59, null, 56, 54, 53, 55, 57,
    58, 52, 58,
  ]),
  baseline: HRV_BASELINE,
});

/** Nhịp tim nghỉ 7 ngày. */
export const trendRestingHr7Fixture = TrendResponseSchema.parse({
  metric: "hr.resting",
  range: 7,
  end: DATE,
  status: "ok",
  points: trendPoints(DATE, [56, 55, 57, 56, 54, 55, 54]),
  baseline: sym(56, 2.5),
});

const STEPS_90_VALUES = Array.from({ length: 90 }, (_, i) => (i === 89 ? 8432 : 6200 + ((i * 1373) % 4100)));

/** Bước chân theo cửa sổ `range`: phần cuối của cùng một chuỗi 90 ngày. Ngày cuối là 8.432 bước, khớp màn Sinh hoạt. */
function stepsTrend(range: 7 | 30 | 90): TrendResponse {
  return TrendResponseSchema.parse({
    metric: "activity_day.steps",
    range,
    end: DATE,
    status: "ok",
    points: trendPoints(DATE, STEPS_90_VALUES.slice(-range)),
    baseline: sym(8250, 1180),
  });
}

/** Bước chân 7 ngày, đủ dữ liệu. */
export const trendSteps7Fixture = stepsTrend(7);

/** Bước chân 30 ngày, đủ dữ liệu (cửa sổ mặc định của màn Sinh hoạt). */
export const trendSteps30Fixture = stepsTrend(30);

/** Bước chân 90 ngày, đủ dữ liệu. */
export const trendSteps90Fixture = stepsTrend(90);

/** Hồi phục 90 ngày của người mới: chỉ 5 ngày cuối có số, chưa có nền. */
export const trendRecoveryLearning90Fixture = TrendResponseSchema.parse({
  metric: "recovery.score",
  range: 90,
  end: DATE,
  status: "ok",
  points: trendPoints(DATE, [...Array.from({ length: 85 }, () => null), 61, 58, 66, 70, 64]),
  baseline: null,
});

/** Cân nặng 7 ngày của tài khoản chưa ghi cân nặng: `no_data`. */
export const trendWeightNoDataFixture = emptyTrend("body.weight", 7, DATE);

/** VO2 max 30 ngày của tài khoản chỉ có Cirqa: chưa từng có giá trị nên `unsupported`. */
export const trendVo2maxCirqaFixture = TrendResponseSchema.parse({ ...emptyTrend("fitness.vo2max", 30, DATE), status: "unsupported" });

/** HRV 30 ngày của tài khoản có dữ liệu chu kỳ, kèm lớp giai đoạn. */
export const trendHrvCycleFixture = TrendResponseSchema.parse({
  ...trendHrv30Fixture,
  cycle: [
    { start: "2026-11-02", end: "2026-11-06", phase: "menstrual" },
    { start: "2026-11-07", end: "2026-11-15", phase: "follicular" },
    { start: "2026-11-16", end: "2026-11-18", phase: "ovulation" },
    { start: "2026-11-19", end: "2026-11-30", phase: "luteal" },
    { start: "2026-12-01", end: "2026-12-01", phase: "menstrual" },
  ],
});

/**
 * Xu hướng 7, 30 và 90 ngày của một mã điểm 0–100 (Căng thẳng, Năng lượng): dao động quanh `center` theo công
 * thức cố định, vài ngày không đeo để trống, ngày cuối đúng bằng `last` (số của ngày trên màn Stress).
 */
function scoreTrends(
  metric: TrendResponse["metric"],
  { last, center, spread, floor = 0, baseline = null }: { last: number; center: number; spread: number; floor?: number; baseline?: TrendResponse["baseline"] },
): TrendResponse[] {
  return ([7, 30, 90] as const).map((range) => {
    const values = Array.from({ length: range }, (_, i): number | null => {
      if (i === range - 1) return last;
      // Mỗi 11 ngày một ngày không đeo, trừ cửa sổ 7 ngày để dòng đọc số các ngày gần đây luôn có số.
      if (range > 7 && i % 11 === 5) return null;
      const wave = ((i * 7 + metric.length) % 9) - 4;
      return Math.min(100, Math.max(floor, Math.round(center + (wave * spread) / 4)));
    });
    return TrendResponseSchema.parse({ metric, range, end: DATE, status: "ok", points: trendPoints(DATE, values), baseline });
  });
}

/** Sáu xu hướng của màn Stress và năng lượng; chỉ Căng thẳng có dải nền `25–37` như thiết kế. */
export const stressEnergyTrendFixtures: ReadonlyArray<TrendResponse> = [
  ...scoreTrends("stress.self_avg", { last: 38, center: 31, spread: 8, baseline: sym(31, 6) }),
  ...scoreTrends("stress.self_sleep_avg", { last: 12, center: 14, spread: 6 }),
  ...scoreTrends("stress.avg", { last: 32, center: 30, spread: 8 }),
  ...scoreTrends("energy.self_wake", { last: 94, center: 82, spread: 14, floor: 5 }),
  ...scoreTrends("energy.self_bed", { last: 29, center: 30, spread: 10, floor: 5 }),
  ...scoreTrends("energy.vendor_max", { last: 92, center: 86, spread: 12, floor: 5 }),
];

/**
 * Xu hướng mẫu theo mã chỉ số và cửa sổ cho chế độ mock, ca có nền đầy đủ. Ca đang học
 * (`trendRecoveryLearning90Fixture`) chỉ dùng cho kịch bản `learning`.
 */
export const trendFixtures: ReadonlyArray<TrendResponse> = [
  trendHrv30Fixture,
  trendRestingHr7Fixture,
  trendSteps7Fixture,
  trendSteps30Fixture,
  trendSteps90Fixture,
  ...stressEnergyTrendFixtures,
];
