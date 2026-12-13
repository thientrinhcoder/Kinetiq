import { Inject, Injectable } from "@nestjs/common";
import type { TrainingStatusDay } from "@kinetiq/contracts";
import { scores } from "@kinetiq/db";
import { and, eq } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildTrainingStatusDay } from "./training-status-day.js";

/**
 * Trạng thái tập luyện của chính người gọi, đọc qua `UserContextService` (RLS). Luôn lọc theo mã của phiên: Admin
 * đọc được dòng của mọi người ở tầng RLS nhưng route chỉ trả dữ liệu của mình.
 */
@Injectable()
export class TrainingStatusService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** `date` đã kiểm dạng `YYYY-MM-DD`. Dòng lệch hợp đồng ném lỗi (500), không trả nhãn sai. */
  async getDay(session: UserContextSession, date: string): Promise<TrainingStatusDay> {
    const userId = session.user.id;
    const rows = await this.userContext.run(session, (tx) =>
      tx
        .select({
          value: scores.value,
          confidence: scores.confidence,
          algoVersion: scores.algoVersion,
          components: scores.components,
        })
        .from(scores)
        .where(and(eq(scores.userId, userId), eq(scores.scoreDate, date), eq(scores.kind, "training_status"))),
    );
    return buildTrainingStatusDay(date, rows);
  }
}
