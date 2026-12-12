import { Inject, Injectable } from "@nestjs/common";
import type { TodayResponse } from "@kinetiq/contracts";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildTodaySummary } from "./build-today-summary.js";

/** Tóm tắt ngày của chính người gọi, đọc trong một transaction mang ngữ cảnh RLS của phiên. */
@Injectable()
export class TodayService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** `date` đã qua `TodayDatePipe`. */
  getDay(session: UserContextSession, date: string): Promise<TodayResponse> {
    return this.userContext.run(session, (tx) => buildTodaySummary(tx, session.user.id, date));
  }
}
