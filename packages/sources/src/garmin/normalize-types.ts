// Kiểu dòng chuẩn hoá của Garmin: mỗi interface khớp cột của một bảng (`@kinetiq/db`), không gồm
// `user_id`, `source`, `id`, `created_at`, `updated_at`. Số vắng là `null`, không bao giờ 0.

export interface NormalizedDailyMetric {
  metricDate: string;
  rawPayloadId: string;
  hrvNightAvgMs: number | null;
  restingHrBpm: number | null;
  minHrBpm: number | null;
  maxHrBpm: number | null;
  steps: number | null;
  intensityMinutesModerate: number | null;
  intensityMinutesVigorous: number | null;
  stressAvg: number | null;
  bodyBatteryMax: number | null;
  bodyBatteryMin: number | null;
  bodyBatteryLatest: number | null;
  napSeconds: number | null;
  stepsGoal: number | null;
  distanceM: number | null;
  floorsUp: number | null;
  floorsDown: number | null;
  kcalActive: number | null;
  kcalResting: number | null;
  kcalTotal: number | null;
  intensityMinutesGoal: number | null;
  waterMl: number | null;
  waterGoalMl: number | null;
  stressMax: number | null;
  stressRestSeconds: number | null;
  stressLowSeconds: number | null;
  stressMediumSeconds: number | null;
  stressHighSeconds: number | null;
  stressActivitySeconds: number | null;
  stressUncategorizedSeconds: number | null;
  stressQualifier: string | null;
  bodyBatteryCharged: number | null;
  bodyBatteryDrained: number | null;
  bodyBatteryEvents: BodyBatteryEvent[] | null;
  respAvgBrpm: number | null;
  respMinBrpm: number | null;
  respMaxBrpm: number | null;
  restingHr7dBpm: number | null;
  abnormalHrThresholdBpm: number | null;
  hrvNight5minHighMs: number | null;
  hrvWeeklyAvgMs: number | null;
  hrvBaselineLowUpperMs: number | null;
  hrvBaselineBalancedLowMs: number | null;
  hrvBaselineBalancedUpperMs: number | null;
  hrvStatus: string | null;
  spo2AvgPct: number | null;
  spo2MinPct: number | null;
  spo2LatestPct: number | null;
  spo2SleepAvgPct: number | null;
  spo2Avg7dPct: number | null;
  sleepNeedBaselineMin: number | null;
  sleepNeedActualMin: number | null;
  sleepNeedNextMin: number | null;
  bedtimeWindowStartMin: number | null;
  bedtimeWindowEndMin: number | null;
  circadianWindowStartMin: number | null;
  circadianWindowMidpointMin: number | null;
  circadianWindowEndMin: number | null;
  circadianLastMidpointMin: number | null;
  circadianStatus: string | null;
}

/** Sự kiện Body Battery (`daily_metrics.body_battery_events`). */
export interface BodyBatteryEvent {
  /** Nhãn thô của Garmin, ví dụ `SLEEP`, `ACTIVITY`, `STRESS`. */
  type: string;
  /** ISO UTC. */
  startAt: string;
  durationSec: number | null;
  /** Âm là tiêu. */
  impact: number | null;
}

export interface NormalizedSleep {
  sleepDate: string;
  rawPayloadId: string;
  sleepStart: Date;
  sleepEnd: Date;
  asleepSeconds: number;
  deepSeconds: number | null;
  lightSeconds: number | null;
  remSeconds: number | null;
  awakeSeconds: number | null;
  awakeCount: number | null;
  avgRespirationBrpm: number | null;
  avgSpo2Pct: number | null;
  napSeconds: number | null;
  vendorScore: number | null;
  unmeasurableSeconds: number | null;
  avgHrBpm: number | null;
  minRespirationBrpm: number | null;
  maxRespirationBrpm: number | null;
  minSpo2Pct: number | null;
  maxSpo2Pct: number | null;
  spo2AvgHrBpm: number | null;
  avgStress: number | null;
  deepPct: number | null;
  lightPct: number | null;
  remPct: number | null;
}

export interface NormalizedHrSample {
  ts: Date;
  bpm: number;
  rawPayloadId: string;
}

export interface NormalizedActivity {
  sourceActivityId: string;
  rawPayloadId: string;
  activityType: string;
  name: string | null;
  startAt: Date;
  durationSeconds: number;
  distanceM: number | null;
  avgHrBpm: number | null;
  maxHrBpm: number | null;
  hrZone1Seconds: number | null;
  hrZone2Seconds: number | null;
  hrZone3Seconds: number | null;
  hrZone4Seconds: number | null;
  hrZone5Seconds: number | null;
}

/**
 * Loại chuỗi trong ngày, trùng `daySeriesKinds` của `@kinetiq/db`. Riêng `nap`: mỗi điểm là một giấc ngủ
 * trưa `[phút bắt đầu, phút kết thúc]`, không phải `[phút, giá trị]`.
 */
export const DAY_SERIES_KINDS = ["hrv", "body_battery", "spo2", "hr_abnormal", "nap"] as const;
export type DaySeriesKind = (typeof DAY_SERIES_KINDS)[number];

/** `[phút từ 00:00 giờ Việt Nam của metricDate, giá trị | null]`, phút tăng dần, không trùng. */
export type DaySeriesPoint = [minute: number, value: number | null];

export interface NormalizedDaySeries {
  metricDate: string;
  kind: DaySeriesKind;
  rawPayloadId: string;
  points: DaySeriesPoint[];
}

export interface NormalizedActivitySplit {
  type: string | null;
  durationSec: number | null;
  distanceM: number | null;
  avgSpeedMps: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgPowerW: number | null;
  avgCadence: number | null;
  elevationGainM: number | null;
  kcal: number | null;
}

export interface NormalizedBestSplit {
  distanceM: number;
  durationSec: number;
}

export interface NormalizedStrengthSet {
  category: string;
  subCategory: string | null;
  sets: number | null;
  reps: number | null;
  maxWeightKg: number | null;
  volumeKg: number | null;
}

export interface NormalizedActivityDetail {
  sourceActivityId: string;
  rawPayloadId: string;
  startAt: Date;
  detailFetched: boolean;
  isPr: boolean | null;
  lapCount: number | null;
  movingSeconds: number | null;
  elapsedSeconds: number | null;
  speedAvgMps: number | null;
  speedMaxMps: number | null;
  gapMps: number | null;
  hrMinBpm: number | null;
  powerAvgW: number | null;
  powerMaxW: number | null;
  powerNormW: number | null;
  powerZone1Seconds: number | null;
  powerZone2Seconds: number | null;
  powerZone3Seconds: number | null;
  powerZone4Seconds: number | null;
  powerZone5Seconds: number | null;
  cadenceAvgSpm: number | null;
  cadenceMaxSpm: number | null;
  groundContactMs: number | null;
  verticalOscillationCm: number | null;
  verticalRatioPct: number | null;
  strideLengthCm: number | null;
  elevationGainM: number | null;
  elevationLossM: number | null;
  elevationMinM: number | null;
  elevationMaxM: number | null;
  teAerobic: number | null;
  teAnaerobic: number | null;
  teLabel: string | null;
  vendorLoad: number | null;
  kcal: number | null;
  kcalBmr: number | null;
  intensityMinutesModerate: number | null;
  intensityMinutesVigorous: number | null;
  bodyBatteryDelta: number | null;
  waterLossMl: number | null;
  staminaBeginPct: number | null;
  staminaEndPct: number | null;
  staminaMinPct: number | null;
  impactLoad: number | null;
  tempAvgC: number | null;
  tempMinC: number | null;
  tempMaxC: number | null;
  recoveryHrBpm: number | null;
  rpe: number | null;
  feel: number | null;
  compliancePct: number | null;
  totalSets: number | null;
  totalReps: number | null;
  splits: NormalizedActivitySplit[];
  bestSplits: NormalizedBestSplit[];
  strengthSets: NormalizedStrengthSet[];
}

export interface NormalizedFitnessMetric {
  metricDate: string;
  rawPayloadId: string;
  vo2max: number | null;
  vo2maxCycling: number | null;
  fitnessAge: number | null;
  fitnessAgePrevious: number | null;
  chronologicalAge: number | null;
  fitnessAgeBmi: number | null;
  fitnessAgeRhrBpm: number | null;
  vigorousDaysAvg: number | null;
  vigorousMinutesAvg: number | null;
}

export interface NormalizedBodyMeasurement {
  measureDate: string;
  rawPayloadId: string;
  measuredAt: Date | null;
  weightKg: number | null;
  bmi: number | null;
  bodyFatPct: number | null;
  bodyWaterPct: number | null;
  boneMassKg: number | null;
  muscleMassKg: number | null;
  visceralFat: number | null;
  metabolicAge: number | null;
  physiqueRating: number | null;
}

/** Giai đoạn chu kỳ, trùng `cyclePhases` của `@kinetiq/db` và `CyclePhase` của contracts. */
export type CyclePhase = "menstrual" | "follicular" | "ovulation" | "luteal";

export interface NormalizedCycleDay {
  cycleDate: string;
  rawPayloadId: string;
  phase: CyclePhase | null;
  dayInCycle: number;
  cycleStart: string;
  predicted: boolean | null;
}

export interface NormalizedGarminData {
  dailyMetrics: NormalizedDailyMetric[];
  sleeps: NormalizedSleep[];
  hrSamples: NormalizedHrSample[];
  activities: NormalizedActivity[];
  daySeries: NormalizedDaySeries[];
  activityDetails: NormalizedActivityDetail[];
  fitnessMetrics: NormalizedFitnessMetric[];
  bodyMeasurements: NormalizedBodyMeasurement[];
  cycleDays: NormalizedCycleDay[];
}
