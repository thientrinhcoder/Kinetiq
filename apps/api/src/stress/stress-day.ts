import { kinetiqStressFromRow, type GarminStress, type StressDay } from "@kinetiq/contracts";
import type { dailyMetrics, scores } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { pickAlgoVersion } from "../scores/score-day.js";

/** Dòng `scores` kind `stress` của một ngày (mọi phiên bản công thức). */
export type StressScoreRow = Pick<typeof scores.$inferSelect, "value" | "confidence" | "algoVersion" | "components">;

/** Số stress Garmin của một ngày trong `daily_metrics`. */
export type GarminStressRow = Pick<
  typeof dailyMetrics.$inferSelect,
  | "stressAvg"
  | "stressMaxLevel"
  | "stressQualifier"
  | "stressRestSeconds"
  | "stressLowSeconds"
  | "stressMediumSeconds"
  | "stressHighSeconds"
  | "stressActivitySeconds"
  | "stressUncategorizedSeconds"
>;

export function garminStressOf(row: GarminStressRow | undefined): GarminStress {
  return {
    avg: row?.stressAvg ?? null,
    maxLevel: row?.stressMaxLevel ?? null,
    qualifier: row?.stressQualifier ?? null,
    durationSec: {
      rest: row?.stressRestSeconds ?? null,
      low: row?.stressLowSeconds ?? null,
      medium: row?.stressMediumSeconds ?? null,
      high: row?.stressHighSeconds ?? null,
      activity: row?.stressActivitySeconds ?? null,
      uncategorized: row?.stressUncategorizedSeconds ?? null,
    },
  };
}

/**
 * `StressDay` của `date`: điểm Kinetiq đọc ở phiên bản công thức hiện hành nếu có, không thì phiên bản mới
 * nhất đã có (cùng quy tắc `GET /api/scores/:date`), cộng số Garmin để đối chiếu. Ngày chưa có dòng điểm thì
 * `kinetiq` null và `algoVersion` là phiên bản hiện hành. `components` sai dạng ném lỗi (dữ liệu hỏng, 500).
 */
export function buildStressDay(date: string, rows: readonly StressScoreRow[], garmin: GarminStressRow | undefined): StressDay {
  const version = pickAlgoVersion(new Set(rows.map((row) => row.algoVersion)), ALGO_VERSION);
  const chosen = rows.find((row) => row.algoVersion === version);
  return {
    date,
    algoVersion: version ?? ALGO_VERSION,
    kinetiq: chosen ? kinetiqStressFromRow(chosen) : null,
    garmin: garminStressOf(garmin),
  };
}
