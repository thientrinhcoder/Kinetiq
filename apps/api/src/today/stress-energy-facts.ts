import { StressEnergyFactsSchema, type StressEnergyFacts } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { evaluateEnergyRule, evaluateStressRule } from "@kinetiq/scoring";
import { readStressEnergy } from "./today-derived.js";

/**
 * Công cụ đọc cho trợ lý (`getStressEnergy(date)`): chỉ trả dữ kiện Căng thẳng và Năng lượng của `date`,
 * không có lời văn; E8 viết lời từ đây. Dùng cùng `readStressEnergy` và cùng luật §10.6 với
 * `buildTodaySummary`, nên số giống hệt `GET /api/today` và `recommendation.facts`. Chạy trong transaction
 * `tx` của `withUserContext`; `date` đã kiểm dạng và không ở tương lai. Kết quả kiểm lại bằng schema.
 */
export async function getStressEnergy(
  tx: UserTransaction,
  userId: string,
  date: string,
  now: Date = new Date(),
): Promise<StressEnergyFacts> {
  const summary = await readStressEnergy(tx, userId, date, now);
  const stressRule = evaluateStressRule(summary.stressDays, date);
  return StressEnergyFactsSchema.parse({
    date,
    stressYesterday: summary.stressYesterday,
    energy: summary.energy,
    breathing: stressRule.status === "evaluated" ? stressRule.facts : null,
    energyAt1400: summary.energyDay === null ? null : evaluateEnergyRule(summary.energyDay, date),
  });
}
