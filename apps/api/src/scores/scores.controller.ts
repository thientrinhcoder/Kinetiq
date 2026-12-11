import { Controller, Get, Inject, Param } from "@nestjs/common";
import type { ScoreDay } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ScoreDatePipe } from "./score-date.pipe.js";
import { ScoresService } from "./scores.service.js";

/**
 * Điểm một ngày của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Bị chặn khi đang
 * dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED) như các route dữ liệu khác.
 */
@Controller("scores")
export class ScoresController {
  constructor(@Inject(ScoresService) private readonly scores: ScoresService) {}

  /** Ngày chưa có điểm vẫn 200: `calibration.stage = learning`, ba điểm null. Ngày sai dạng thì 400. */
  @Get(":date")
  day(@CurrentSession() session: AuthSession, @Param("date", new ScoreDatePipe()) date: string): Promise<ScoreDay> {
    return this.scores.getDay(session, date);
  }
}
