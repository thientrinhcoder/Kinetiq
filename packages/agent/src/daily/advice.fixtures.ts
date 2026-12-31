// Lời khuyên mẫu cho kiểm thử của gói trợ lý: dựng bằng đúng `recommend()` và `buildAdvice()` của `@kinetiq/scoring`
// với số gần dữ liệu thật của admin ngày 11/12/2026.
import { DEFAULT_AGENT_PROFILE, type DayAdvice, type Recommendation } from "@kinetiq/contracts";
import { buildAdvice, recommend, type RecommendInput } from "@kinetiq/scoring";

const stats = { n: 28, stage: "full" as const, mu: 52, sigma: 2 };
const reading = (date: string) => ({ date, hrvMs: 61, restingHrBpm: 52, respirationBrpm: 15, spo2SleepAvgPct: 95 });

export const FIXTURE_INPUT: RecommendInput = {
  date: "2026-12-11",
  recovery: { value: 78, zone: "green" },
  sleepScore: 84,
  hrvZ: 0.3,
  baselines: { lnHrv: { ...stats, mu: Math.log(61), sigma: 0.1 }, restingHr: stats, respiration: { ...stats, mu: 15, sigma: 0.5 } },
  recentReadings: [reading("2026-12-09"), reading("2026-12-10"), reading("2026-12-11")],
  illnessSigns: false,
  strainLast7Days: [8, 9, 10, 7, 8, 9, 10],
  load: { acwr: 1.05, band: "optimal" },
  target: { min: 11.9, max: 14.9, cap: null },
  sleepNeedMin: 450,
  sleepDebtMin: 93,
  sleepConsistency: 25,
  bedtime: "22:30",
  // Tăng cường, vùng 4–5 mới 4 phút: dải xanh kê buổi chất lượng vùng 4.
  intensityWeek: { weekStart: "2026-12-07", goalMin: 150, doneMin: 144, zones: { z1: 50, z2: 110, z3: 30, z4: 4, z5: 0 } },
  trainingGoal: "improve",
  weightKg: 67.5,
  exerciseHoursToday: 0,
  topSport28d: "running",
};

export const FIXTURE_RECOMMENDATION: Recommendation = recommend(FIXTURE_INPUT);

export function fixtureMorningAdvice(input: RecommendInput = FIXTURE_INPUT): DayAdvice {
  return buildAdvice({
    date: FIXTURE_INPUT.date,
    today: FIXTURE_INPUT.date,
    window: "morning",
    availableWindows: ["morning"],
    generatedAt: "2026-12-11T07:02:00+07:00",
    algoVersion: "1.8.0",
    recommendation: recommend(input),
    input,
    asleepMin: 432,
    calibration: { daysCollected: 14, daysRequired: 14 },
    lastKnown: null,
    training: {
      hrZones: { restingHrBpm: 52, hrMaxBpm: 188, zoneFloorsBpm: [100, 119, 138, 151, 169] },
      profile: DEFAULT_AGENT_PROFILE,
      age: 40,
      strainSoFar: null,
    },
    habits: [],
    journalFilledDays: 12,
    tileBaselines: { hrvMs: 55.4, restingHrBpm: 52.3 },
    evening: null,
  });
}
