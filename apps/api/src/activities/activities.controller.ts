import { Controller, Get, Inject, Param } from "@nestjs/common";
import type { ActivityDetail } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import { ActivitiesService } from "./activities.service.js";

/** Chi tiết một hoạt động của chính người đang đăng nhập; không nhận mã người dùng từ ngoài. */
@Controller("activities")
export class ActivitiesController {
  constructor(@Inject(ActivitiesService) private readonly activities: ActivitiesService) {}

  /** `id` là mã hoạt động của Garmin (`TodayActivity.activityId`); không phải của người gọi thì 404. */
  @Get(":id")
  detail(@CurrentSession() session: AuthSession, @Param("id") id: string): Promise<ActivityDetail> {
    return this.activities.getDetail(session, id);
  }
}
