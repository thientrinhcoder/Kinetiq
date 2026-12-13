import { Controller, Get, Inject, Param } from "@nestjs/common";
import type { ReadinessDay } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ScoreDatePipe } from "../scores/score-date.pipe.js";
import { ReadinessService } from "./readiness.service.js";

/**
 * Sẵn sàng tập một ngày của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Bị chặn khi đang
 * dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED) như các route dữ liệu khác.
 */
@Controller("readiness")
export class ReadinessController {
  constructor(@Inject(ReadinessService) private readonly readiness: ReadinessService) {}

  /** Ngày chưa có điểm vẫn 200 với `kinetiq` null. Ngày sai dạng thì 400. */
  @Get(":date")
  day(@CurrentSession() session: AuthSession, @Param("date", new ScoreDatePipe()) date: string): Promise<ReadinessDay> {
    return this.readiness.getDay(session, date);
  }
}
