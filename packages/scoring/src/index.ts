// Công thức tính điểm sức khoẻ thuần, không phụ thuộc I/O.
export const PACKAGE_NAME = "@kinetiq/scoring";

export * from "./params/v1.js";
export * from "./types.js";
export * from "./recompute-scores.js";
export * from "./baseline.js";
export * from "./ewma.js";
export * from "./normal-cdf.js";
export * from "./validate.js";
export * from "./recovery.js";
export * from "./load.js";
export * from "./target-strain.js";
export * from "./hr-zones.js";
export * from "./sleep.js";
export * from "./strain.js";
export * from "./score-day.js";
export * from "./training-status.js";
export * from "./training-status-day.js";
export * from "./readiness.js";
export * from "./readiness-day.js";
export * from "./recommend/types.js";
export * from "./alerts.js";
export * from "./recommend/recommend.js";
export * from "./stress/stress.js";
export * from "./energy/energy.js";
export * from "./baseline-deviation.js";
export * from "./recommend/stress-energy.js";
export * from "./recommend/prescription.js";
export * from "./recommend/safety.js";
export * from "./recommend/safety-copy.js";
export * from "./habit-impact.js";
export * from "./habit-impact-copy.js";
export * from "./algo-version-pick.js";
export * from "./recommend/advice.js";
export * from "./recommend/hr-zone-minutes.js";
export * from "./recommend/zone-guidance.js";
export * from "./recommend/training-checklist.js";
export {
  fmt1,
  fmtDuration,
  fmtInt,
  fmtSeries,
  TRAINING_CHECKLIST_LABELS,
  TRAINING_GOAL_LABELS,
  VO2_TREND_LABELS,
  ZONE2_TALK_TEST,
  finishBeforeLine,
  strengthReminderLine,
  zoneGuidanceNextWeekLine,
  zoneGuidanceTodayLine,
} from "./recommend/copy.js";
