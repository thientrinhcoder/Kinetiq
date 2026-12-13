import { Controller, Get, Inject, Param } from "@nestjs/common";
import type { StressDay } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ScoreDatePipe } from "../scores/score-date.pipe.js";
import { StressService } from "./stress.service.js";

/**
 * Căng thẳng một ngày của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Bị chặn khi đang
 * dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED) như các route dữ liệu khác.
 */
@Controller("stress")
export class StressController {
  constructor(@Inject(StressService) private readonly stress: StressService) {}

  /** Ngày chưa có điểm vẫn 200 với `kinetiq` null. Ngày sai dạng thì 400. */
  @Get(":date")
  day(@CurrentSession() session: AuthSession, @Param("date", new ScoreDatePipe()) date: string): Promise<StressDay> {
    return this.stress.getDay(session, date);
  }
}
