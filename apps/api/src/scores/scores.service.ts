import { Inject, Injectable } from "@nestjs/common";
import { ScoreKindSchema, scoreDayFromRows, type ScoreDay, type ScoreRow } from "@kinetiq/contracts";
import { scores } from "@kinetiq/db";
import { ALGO_VERSION } from "@kinetiq/scoring";
import { and, eq, sql } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { calibrationFor, pickAlgoVersion } from "./score-day.js";

/** Cửa sổ đếm ngày có dữ liệu cho `calibration.daysCollected` (Spec §2: nền 28 ngày). */
export const DATA_WINDOW_DAYS = 28;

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

    const version = pickAlgoVersion(new Set(rows.map((row) => row.algoVersion)), ALGO_VERSION);
    const chosen: ScoreRow[] = rows.filter((row) => row.algoVersion === version).map(toScoreRow);
    return scoreDayFromRows(date, chosen, calibrationFor(chosen, daysWithData), ALGO_VERSION);
  }
}

type SelectedRow = Pick<typeof scores.$inferSelect, "kind" | "value" | "confidence" | "algoVersion" | "components">;

/** `kind`, `confidence` là text có CHECK ở database; kiểm lại theo hợp đồng trước khi ghép. `confidence` null là hợp lệ. */
export function toScoreRow(row: SelectedRow): ScoreRow {
  const { confidence } = row;
  if (confidence !== null && confidence !== "full" && confidence !== "provisional") {
    throw new Error(`ScoresService: confidence không hợp lệ "${confidence}"`);
  }
  return { ...row, kind: ScoreKindSchema.parse(row.kind), confidence };
}
