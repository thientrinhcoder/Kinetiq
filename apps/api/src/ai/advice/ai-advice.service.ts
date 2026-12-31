import { HttpStatus, Inject, Injectable } from "@nestjs/common";
import type { AiAdviceRequest, DayAdvice } from "@kinetiq/contracts";
import type { Database } from "@kinetiq/db";
import { requestAiAdvice, type AiAdviceDeps } from "@kinetiq/worker";
import { adviceViewRequest } from "../../advice/advice.service.js";
import { resolveWindow, serverNow } from "../../advice/advice-window.js";
import { DATABASE } from "../../auth/auth.module.js";
import { ApiException } from "../../common/api-exception.js";
import type { UserContextSession } from "../../database/user-context.service.js";
import { todayInVietnam } from "../../today/today-date.js";

/** Khoá mã hoá và cách tạo bộ nối của hãng AI (`createClient` vắng là bộ nối thật). */
export const AI_ADVICE_DEPS = Symbol("AI_ADVICE_DEPS");

export const NOT_CURRENT_WINDOW_MESSAGE = "Chỉ viết được nhận định cho khung giờ hiện tại của hôm nay.";

/** Viết nhận định AI theo yêu cầu cho khung hiện tại của chính người gọi. */
@Injectable()
export class AiAdviceService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(AI_ADVICE_DEPS) private readonly deps: AiAdviceDeps,
  ) {}

  async write(session: UserContextSession, body: AiAdviceRequest): Promise<DayAdvice> {
    const now = serverNow();
    const current = resolveWindow(now, todayInVietnam(now));
    const path = body.date !== current.adviceDate ? "date" : body.window !== current.window ? "window" : null;
    if (path !== null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
        { path, message: NOT_CURRENT_WINDOW_MESSAGE },
      ]);
    }
    return requestAiAdvice(this.db, session.user.id, adviceViewRequest(current, now), body.force === true, this.deps);
  }
}
