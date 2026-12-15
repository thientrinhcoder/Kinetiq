import { Controller, Get, Inject, Query } from "@nestjs/common";
import type { AdviceWindow, TodayResponse } from "@kinetiq/contracts";
import { AdviceWindowPipe, serverNow } from "../advice/advice-window.js";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { TodayDatePipe } from "./today-date.pipe.js";
import { TodayService } from "./today.service.js";

/**
 * Màn Hôm nay của chính người đang đăng nhập trong một request; không nhận mã người dùng từ ngoài. Bị
 * chặn khi đang dùng mật khẩu tạm (403 PASSWORD_CHANGE_REQUIRED) như các route dữ liệu khác.
 */
@Controller("today")
export class TodayController {
  constructor(@Inject(TodayService) private readonly today: TodayService) {}

  /**
   * `date` bỏ trống là hôm nay giờ Việt Nam. Ngày chưa có dữ liệu vẫn 200 với điểm null và
   * `calibration.stage = learning`; ngày sai dạng hoặc ở tương lai thì 400. `window` (`morning`, `training`,
   * `evening`) bỏ trống là khung hiện tại; khung chưa tới thì 400, ngày đã qua chỉ có `evening`.
   */
  @Get()
  day(
    @CurrentSession() session: AuthSession,
    @Query("date", new TodayDatePipe(() => serverNow())) date: string,
    @Query("window", new AdviceWindowPipe()) window: AdviceWindow | undefined,
  ): Promise<TodayResponse> {
    return this.today.getDay(session, date, window);
  }
}
