import { kinetiqReadinessFromRow, type ReadinessDay } from "@kinetiq/contracts";
import type { scores } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { pickAlgoVersion } from "../scores/score-day.js";

/** Dòng `scores` kind `readiness` của một ngày (mọi phiên bản công thức). */
export type ReadinessScoreRow = Pick<typeof scores.$inferSelect, "value" | "confidence" | "algoVersion" | "components">;

/**
 * `ReadinessDay` của `date`: dòng điểm ở phiên bản công thức hiện hành nếu có, không thì phiên bản mới nhất đã
 * có (cùng quy tắc `GET /api/scores/:date`). Ngày chưa có dòng điểm thì `kinetiq` null và `algoVersion` là phiên bản
 * hiện hành. `components` sai dạng ném lỗi (dữ liệu hỏng, nơi gọi trả 500).
 */
export function buildReadinessDay(date: string, rows: readonly ReadinessScoreRow[]): ReadinessDay {
  const version = pickAlgoVersion(new Set(rows.map((row) => row.algoVersion)), ALGO_VERSION);
  const chosen = rows.find((row) => row.algoVersion === version);
  return {
    date,
    algoVersion: version ?? ALGO_VERSION,
    kinetiq: chosen ? kinetiqReadinessFromRow(chosen) : null,
  };
}
