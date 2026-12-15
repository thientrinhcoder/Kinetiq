import { Controller, Get, Inject } from "@nestjs/common";
import type { HabitImpactListResponse } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { HabitImpactsService } from "./habit-impacts.service.js";

/**
 * Tác động thói quen trong Nhật ký của chính người đang đăng nhập; không nhận mã người dùng hay tham số nào từ ngoài.
 * Như các route `/api/me/journal/*` khác, bị chặn khi đang dùng mật khẩu tạm.
 */
@Controller("me/journal")
export class HabitImpactsController {
  constructor(@Inject(HabitImpactsService) private readonly habitImpacts: HabitImpactsService) {}

  /** Cửa sổ 90 ngày kết thúc hôm nay; mục riêng tư không bao giờ có trong danh sách. */
  @Get("habit-impacts")
  list(@CurrentSession() session: AuthSession): Promise<HabitImpactListResponse> {
    return this.habitImpacts.list(session);
  }
}
