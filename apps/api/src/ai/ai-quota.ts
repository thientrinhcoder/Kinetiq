import type { AiQuota } from "@kinetiq/contracts";
import { readAiUsageCount, type AiUsageKind, type UserTransaction } from "@kinetiq/db";
import { readAiLimits } from "@kinetiq/worker";
import { serverNow } from "../advice/advice-window.js";
import { shiftDate, todayInVietnam } from "../today/today-date.js";

/** Lượt trong ngày giờ Việt Nam. Số đã dùng có thể vượt giới hạn khi vừa bỏ khoá riêng: phần còn lại không âm. */
export function toAiQuota(used: number, limit: number, day: string): AiQuota {
  return { limit, used, remaining: Math.max(0, limit - used), resetsAt: new Date(`${shiftDate(day, 1)}T00:00:00+07:00`).toISOString() };
}

export async function readAiQuota(
  tx: UserTransaction,
  { userId, kind, source }: { userId: string; kind: AiUsageKind; source: "own" | "default" },
): Promise<AiQuota> {
  const day = todayInVietnam(serverNow());
  return toAiQuota(await readAiUsageCount(tx, { userId, day, kind }), readAiLimits(source)[kind], day);
}
