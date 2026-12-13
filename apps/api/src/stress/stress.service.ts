import { Inject, Injectable } from "@nestjs/common";
import type { StressDay } from "@kinetiq/contracts";
import { dailyMetrics, scores } from "@kinetiq/db";
import { and, eq } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildStressDay } from "./stress-day.js";

/**
 * Căng thẳng của chính người gọi, đọc qua `UserContextService` (RLS). Luôn lọc theo mã của phiên: Admin đọc
 * được dòng của mọi người ở tầng RLS nhưng route chỉ trả dữ liệu của mình.
 */
@Injectable()
export class StressService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** `date` đã kiểm dạng `YYYY-MM-DD`. Dòng lệch hợp đồng ném lỗi (500), không trả điểm sai. */
  async getDay(session: UserContextSession, date: string): Promise<StressDay> {
    const userId = session.user.id;
    const { rows, garmin } = await this.userContext.run(session, async (tx) => {
      const found = await tx
        .select({
          value: scores.value,
          confidence: scores.confidence,
          algoVersion: scores.algoVersion,
          components: scores.components,
        })
        .from(scores)
        .where(and(eq(scores.userId, userId), eq(scores.scoreDate, date), eq(scores.kind, "stress")));
      const [metrics] = await tx
        .select({
          stressAvg: dailyMetrics.stressAvg,
          stressMaxLevel: dailyMetrics.stressMaxLevel,
          stressQualifier: dailyMetrics.stressQualifier,
          stressRestSeconds: dailyMetrics.stressRestSeconds,
          stressLowSeconds: dailyMetrics.stressLowSeconds,
          stressMediumSeconds: dailyMetrics.stressMediumSeconds,
          stressHighSeconds: dailyMetrics.stressHighSeconds,
          stressActivitySeconds: dailyMetrics.stressActivitySeconds,
          stressUncategorizedSeconds: dailyMetrics.stressUncategorizedSeconds,
        })
        .from(dailyMetrics)
        .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.source, "garmin"), eq(dailyMetrics.metricDate, date)));
      return { rows: found, garmin: metrics };
    });
    return buildStressDay(date, rows, garmin);
  }
}
