import { Inject, Injectable } from "@nestjs/common";
import type { AdviceWindow, StressEnergyFacts, TodayResponse } from "@kinetiq/contracts";
import { resolveWindow, serverNow } from "../advice/advice-window.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { buildTodaySummary } from "./build-today-summary.js";
import { getStressEnergy } from "./stress-energy-facts.js";

/** Tóm tắt ngày của chính người gọi, đọc trong một transaction mang ngữ cảnh RLS của phiên. */
@Injectable()
export class TodayService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /**
   * `date` đã qua `TodayDatePipe`, `window` đã qua `AdviceWindowPipe`. Khung chưa tới thì 400 trước khi mở transaction.
   */
  getDay(session: UserContextSession, date: string, window?: AdviceWindow): Promise<TodayResponse> {
    const now = serverNow();
    const resolved = resolveWindow(now, date, window);
    return this.userContext.run(session, (tx) => buildTodaySummary(tx, session.user.id, date, now, resolved));
  }

  /** Công cụ đọc của trợ lý: chỉ dữ kiện Căng thẳng và Năng lượng của `date` (đã qua `TodayDatePipe`). */
  getStressEnergy(session: UserContextSession, date: string): Promise<StressEnergyFacts> {
    return this.userContext.run(session, (tx) => getStressEnergy(tx, session.user.id, date));
  }
}
