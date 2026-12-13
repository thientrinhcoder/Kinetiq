import { Controller, Get, Inject, Param } from "@nestjs/common";
import type { TrainingStatusDay } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ScoreDatePipe } from "../scores/score-date.pipe.js";
import { TrainingStatusService } from "./training-status.service.js";

/**
 * Trạng thái tập luyện một ngày của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. Bị chặn khi đang
 * dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED) như các route dữ liệu khác.
 */
@Controller("training-status")
export class TrainingStatusController {
  constructor(@Inject(TrainingStatusService) private readonly trainingStatus: TrainingStatusService) {}

  /** Ngày chưa có điểm vẫn 200 với `kinetiq` null. Ngày sai dạng thì 400. */
  @Get(":date")
  day(@CurrentSession() session: AuthSession, @Param("date", new ScoreDatePipe()) date: string): Promise<TrainingStatusDay> {
    return this.trainingStatus.getDay(session, date);
  }
}
