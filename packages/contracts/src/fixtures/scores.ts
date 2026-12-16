import { ProfileSchema, ScoreDaySchema, type ScoreDay, type ScoreKind, type ScoreRow } from "../scores.js";

// Số liệu theo test vector Spec §13 (nam, 38 tuổi, HRmax 184, nền nhịp nghỉ 54, nền HRV 58 ms).

export const profileFixture = ProfileSchema.parse({
  birthYear: 1988,
  sex: "male",
  sleepNeedBaseMin: null,
  heightCm: 168,
  smokingStatus: "former",
  smokingQuitYear: 2019,
  weeklyIntensityGoalMin: 150,
  trainingGoal: "improve",
  morningTime: "06:25",
});

const sleepTestVector = {
  value: 86.4,
  band: "optimal",
  need: { totalMin: 500.3, baseMin: 450, strainBonusMin: 16.8, debtMin: 33.5, napDeductionMin: 0 },
  secondary: { efficiencyPct: 91.5, consistency: 84, restorativePct: 41.2, debtMin: 33.5 },
  bedtime: "21:25",
  confidence: "full",
  components: [
    { key: "asleep", value: 432, unit: "min", baseline: null, z: null, weight: null, contribution: null },
    { key: "need", value: 500.3, unit: "min", baseline: null, z: null, weight: null, contribution: null },
  ],
  flags: [],
} as const;

const strainTestVector = {
  value: 11.05,
  trimp: 111.77,
  activities: [
    {
      activityId: "act-run-1",
      type: "running",
      name: "Chạy bộ buổi sáng",
      startAt: "2026-12-01T06:30:00+07:00",
      durationMin: 45,
      trimp: 87.8,
      strain: 9.79,
      muscularLoadKg: 0,
    },
  ],
  target: { min: 11.6, max: 14.6, cap: null },
  load: { acute: 98.4, chronic: 120, acwr: 0.82, diffPct: -18, band: "optimal" },
  confidence: "full",
  components: [{ key: "trimp", value: 111.77, unit: "trimp", baseline: null, z: null, weight: null, contribution: null }],
  flags: [],
} as const;

/** Ngày bình thường: Hồi phục 75,7 → 76%, dải xanh. */
export const scoreDayReadyFixture: ScoreDay = ScoreDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  recovery: {
    value: 75.7,
    band: "green",
    cap: null,
    confidence: "full",
    components: [
      { key: "hrv", value: 61, unit: "ms", baseline: 58, z: 0.504, weight: 0.5, contribution: 0.252 },
      { key: "resting_hr", value: 53, unit: "bpm", baseline: 54, z: 0.5, weight: 0.25, contribution: 0.125 },
      { key: "sleep", value: 92, unit: "pct", baseline: null, z: 0.467, weight: 0.15, contribution: 0.07 },
      { key: "respiration", value: 14.5, unit: "brpm", baseline: 14.6, z: 0, weight: 0.1, contribution: 0 },
    ],
    flags: [],
  },
  sleep: sleepTestVector,
  strain: strainTestVector,
});

/** HRV giảm: Hồi phục 14,7 → 15%, dải đỏ. */
export const scoreDayLowRecoveryFixture: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  recovery: {
    value: 14.7,
    band: "red",
    cap: null,
    confidence: "full",
    components: [
      { key: "hrv", value: 49, unit: "ms", baseline: 58, z: -1.686, weight: 0.5, contribution: -0.843 },
      { key: "resting_hr", value: 57, unit: "bpm", baseline: 54, z: -1.5, weight: 0.25, contribution: -0.375 },
      { key: "sleep", value: 82, unit: "pct", baseline: null, z: -0.2, weight: 0.15, contribution: -0.03 },
      { key: "respiration", value: 15.2, unit: "brpm", baseline: 14.6, z: -0.5, weight: 0.1, contribution: -0.05 },
    ],
    flags: [],
  },
});

/** "Đang học cơ thể bạn (5/14 ngày)": chưa có Hồi phục; Giấc ngủ và Strain vẫn tính. */
export const scoreDayLearningFixture: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  calibration: { stage: "learning", daysCollected: 5, daysRequired: 14 },
  recovery: { value: null, band: null, cap: null, confidence: null, components: [], flags: [] },
  sleep: { ...sleepTestVector, confidence: null },
  strain: { ...strainTestVector, target: null, load: null, confidence: null },
});

/** "Tạm tính" (nền 9 ngày) kèm "Độ tin cậy thấp": thiếu dữ liệu đeo nên Strain chỉ tính buổi tập. */
export const scoreDayLowConfidenceFixture: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  calibration: { stage: "provisional", daysCollected: 9, daysRequired: 14 },
  recovery: { ...scoreDayReadyFixture.recovery, confidence: "provisional", flags: ["provisional"] },
  strain: {
    ...strainTestVector,
    value: 9.79,
    trimp: 87.8,
    confidence: "provisional",
    flags: ["low_wear_coverage", "activities_only", "provisional"],
  },
});

/** Spec §3.1: thiếu HRV đêm qua thì không tính Hồi phục; Giấc ngủ và Strain vẫn tính. */
export const scoreDayMissingHrvFixture: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  recovery: { value: null, band: null, cap: null, confidence: null, components: [], flags: ["missing_hrv"] },
});

/**
 * Spec §4.3, §6.5: có từ 2 dấu hiệu sắp ốm nên Hồi phục bị giới hạn ở 40 (công thức ra 75,7) và Strain
 * mục tiêu có trần 8.
 */
export const scoreDayCappedFixture: ScoreDay = ScoreDaySchema.parse({
  ...scoreDayReadyFixture,
  recovery: { ...scoreDayReadyFixture.recovery, value: 40, band: "yellow", cap: 40, flags: ["cap_illness_signs"] },
  strain: { ...scoreDayReadyFixture.strain, target: { min: 11.6, max: 14.6, cap: 8 } },
});

/**
 * Tách một ngày điểm thành các dòng `scores` như luồng tính lại ghi. Loại không có điểm và không có cờ
 * lý do thì không có dòng; loại không có điểm nhưng có cờ (thiếu HRV) vẫn có dòng với `value` null.
 */
function rowsOfDay(day: ScoreDay): ScoreRow[] {
  const kinds: ScoreKind[] = ["recovery", "sleep", "strain"];
  return kinds.flatMap((kind) => {
    const { value, confidence, ...components } = day[kind];
    if (value === null && components.flags.length === 0) return [];
    return [{ kind, value, confidence, algoVersion: day.algoVersion, components }];
  });
}

/** Ba dòng `scores` (recovery, sleep, strain) của ngày 01/12/2026 trong `scoreDayReadyFixture`. */
export const scoreRowsReadyFixture: ScoreRow[] = rowsOfDay(scoreDayReadyFixture);

/** Các dòng `scores` của `scoreDayMissingHrvFixture`: dòng `recovery` có `value` và `confidence` null, cờ `missing_hrv`. */
export const scoreRowsMissingHrvFixture: ScoreRow[] = rowsOfDay(scoreDayMissingHrvFixture);
