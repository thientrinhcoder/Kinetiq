import { Body, Controller, Get, Inject, Patch, Query } from "@nestjs/common";
import type { ProactiveAlertListResponse, WeeklySummaryListResponse } from "@kinetiq/contracts";
import { CurrentSession, type AuthSession } from "../auth/auth-decorators.js";
import {
  PatchNotificationPrefsBodyPipe,
  ProactiveAlertRangeQueryPipe,
  WeeklyLimitQueryPipe,
  type AlertDateRange,
  type NotificationPrefs,
  type PatchNotificationPrefsRequest,
} from "./weekly-summaries-body.pipe.js";
import { WeeklySummariesService } from "./weekly-summaries.service.js";

/**
 * Tổng kết tuần, cảnh báo chủ động và giờ tổng kết tuần của chính người đang đăng nhập; không nhận mã người dùng từ
 * ngoài. Như các route `/api/me/*` khác, bị chặn khi đang dùng mật khẩu tạm.
 */
@Controller("me")
export class WeeklySummariesController {
  constructor(@Inject(WeeklySummariesService) private readonly weekly: WeeklySummariesService) {}

  /** `?limit=4` (1–12) tuần gần nhất, tuần mới nhất ở đầu. */
  @Get("weekly-summaries")
  summaries(
    @CurrentSession() session: AuthSession,
    @Query(new WeeklyLimitQueryPipe()) limit: number,
  ): Promise<WeeklySummaryListResponse> {
    return this.weekly.listSummaries(session, limit);
  }

  /** Cảnh báo chủ động `?from&to` (tối đa 90 ngày), mới nhất trước. */
  @Get("proactive-alerts")
  alerts(
    @CurrentSession() session: AuthSession,
    @Query(new ProactiveAlertRangeQueryPipe()) range: AlertDateRange,
  ): Promise<ProactiveAlertListResponse> {
    return this.weekly.listAlerts(session, range);
  }

  @Get("notification-prefs")
  prefs(@CurrentSession() session: AuthSession): Promise<NotificationPrefs> {
    return this.weekly.getPrefs(session);
  }

  /** Đổi giờ tổng kết tuần (18:00–23:30, bước 15 phút). */
  @Patch("notification-prefs")
  patchPrefs(
    @CurrentSession() session: AuthSession,
    @Body(new PatchNotificationPrefsBodyPipe()) body: PatchNotificationPrefsRequest,
  ): Promise<NotificationPrefs> {
    return this.weekly.patchPrefs(session, body);
  }
}
