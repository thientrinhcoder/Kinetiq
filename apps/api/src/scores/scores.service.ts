import { Inject, Injectable } from "@nestjs/common";
import type { ScoreDay } from "@kinetiq/contracts";
import { scores } from "@kinetiq/db";
import { and, eq, sql } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { DATA_WINDOW_DAYS, scoreDayFromStoredRows } from "./score-day.js";

/**
 * Điểm của chính người gọi, đọc qua `UserContextService` (RLS). Luôn lọc theo mã của phiên: Admin đọc
 * được dòng của mọi người ở tầng RLS nhưng route chỉ trả điểm của mình.
 */
@Injectable()
export class ScoresService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** `date` đã kiểm dạng `YYYY-MM-DD`. Dòng lệch hợp đồng ném lỗi (500), không trả điểm sai. */
  async getDay(session: UserContextSession, date: string): Promise<ScoreDay> {
    const userId = session.user.id;
    const { rows, daysWithData } = await this.userContext.run(session, async (tx) => {
      const found = await tx
        .select({
          kind: scores.kind,
          value: scores.value,
          confidence: scores.confidence,
          algoVersion: scores.algoVersion,
          components: scores.components,
        })
        .from(scores)
        .where(and(eq(scores.userId, userId), eq(scores.scoreDate, date)));
      const counted = await tx.execute<{ n: number }>(sql`
        select count(*)::int as n from (
          select sleep_date as day from sleeps
           where user_id = ${userId} and sleep_date >= ${date}::date - ${DATA_WINDOW_DAYS}::int and sleep_date < ${date}::date
          union
          select metric_date from daily_metrics
           where user_id = ${userId} and metric_date >= ${date}::date - ${DATA_WINDOW_DAYS}::int and metric_date < ${date}::date
        ) as days`);
      return { rows: found, daysWithData: counted.rows[0]?.n ?? 0 };
    });

    return scoreDayFromStoredRows(date, rows, daysWithData);
  }
}
