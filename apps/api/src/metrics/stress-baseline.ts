import type { MetricBaseline } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { BASELINE, stressBaselines, type RecommendStressDay } from "@kinetiq/scoring";
import { shiftDate } from "../today/today-date.js";
import { readStressSummaries } from "./derived-days.js";

const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Dải nền cá nhân của Căng thẳng TB tự tính cho ngày `end` (Spec §2.2: 28 ngày trước, không gồm `end`).
 * Cùng quy ước với dải HRV, nhịp nghỉ của màn Hồi phục: `mean` = μ, `sd` = σ, `low` = μ − σ, `high` = μ + σ,
 * làm tròn 2 chữ số; nền còn `learning` thì `null`.
 */
export async function readStressBaselineAt(tx: UserTransaction, userId: string, end: string): Promise<MetricBaseline | null> {
  const summaries = await readStressSummaries(tx, userId, shiftDate(end, -BASELINE.windowDays), shiftDate(end, -1));
  // `stressBaselines` không đọc chuỗi trong ngày khi tính nền; tóm tắt đủ cho nền.
  const days: RecommendStressDay[] = summaries.map((d) => ({ ...d, series: [] }));
  const { avg } = stressBaselines(days, end);
  if (avg.stage === "learning" || avg.mu === null || avg.sigma === null) return null;
  return { mean: round2(avg.mu), sd: round2(avg.sigma), low: round2(avg.mu - avg.sigma), high: round2(avg.mu + avg.sigma) };
}
