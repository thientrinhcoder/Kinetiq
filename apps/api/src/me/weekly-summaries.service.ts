import { Inject, Injectable } from "@nestjs/common";
import {
  DEFAULT_WEEKLY_SUMMARY_TIME,
  ProactiveAlertListResponseSchema,
  WeeklySummaryListResponseSchema,
  type ProactiveAlertListResponse,
  type WeeklySummaryListResponse,
} from "@kinetiq/contracts";
import { notificationPrefs, proactiveAlerts, weeklySummaries, type UserTransaction } from "@kinetiq/db";
import { and, between, desc, eq } from "drizzle-orm";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import {
  NotificationPrefsSchema,
  type AlertDateRange,
  type NotificationPrefs,
  type PatchNotificationPrefsRequest,
} from "./weekly-summaries-body.pipe.js";

/**
 * Tổng kết tuần, cảnh báo chủ động và giờ tổng kết tuần của chính người gọi (Spec §10.10). Đọc và ghi qua
 * `UserContextService` (RLS), luôn lọc theo mã của phiên. Dữ liệu đã lưu đi qua schema của hợp đồng trước khi trả:
 * dòng lệch hợp đồng là lỗi 500, không trả số sai.
 */
@Injectable()
export class WeeklySummariesService {
  constructor(@Inject(UserContextService) private readonly userContext: UserContextService) {}

  /** `limit` tuần gần nhất, tuần mới nhất ở đầu. */
  listSummaries(session: UserContextSession, limit: number): Promise<WeeklySummaryListResponse> {
    return this.userContext.run(session, async (tx) => {
      const rows = await tx
        .select({ payload: weeklySummaries.payload })
        .from(weeklySummaries)
        .where(eq(weeklySummaries.userId, session.user.id))
        .orderBy(desc(weeklySummaries.weekStart))
        .limit(limit);
      return WeeklySummaryListResponseSchema.parse({ summaries: rows.map((r) => r.payload) });
    });
  }

  /** Cảnh báo chủ động trong `[from, to]`, mới nhất trước (cùng ngày thì theo mã). */
  listAlerts(session: UserContextSession, range: AlertDateRange): Promise<ProactiveAlertListResponse> {
    return this.userContext.run(session, async (tx) => {
      const rows = await tx
        .select({
          date: proactiveAlerts.date,
          code: proactiveAlerts.code,
          payload: proactiveAlerts.payload,
          messageText: proactiveAlerts.messageText,
          createdAt: proactiveAlerts.createdAt,
        })
        .from(proactiveAlerts)
        .where(and(eq(proactiveAlerts.userId, session.user.id), between(proactiveAlerts.date, range.from, range.to)))
        .orderBy(desc(proactiveAlerts.date), proactiveAlerts.code);
      return ProactiveAlertListResponseSchema.parse({
        alerts: rows.map((r) => ({
          date: r.date,
          code: r.code,
          alert: r.payload,
          messageText: r.messageText,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    });
  }

  getPrefs(session: UserContextSession): Promise<NotificationPrefs> {
    return this.userContext.run(session, (tx) => this.readPrefs(tx, session));
  }

  /** Đổi giờ tổng kết tuần; chưa có dòng `notification_prefs` thì tạo với mặc định của các cột khác. */
  patchPrefs(session: UserContextSession, body: PatchNotificationPrefsRequest): Promise<NotificationPrefs> {
    return this.userContext.run(session, async (tx) => {
      await tx
        .insert(notificationPrefs)
        .values({ userId: session.user.id, weeklySummaryTime: body.weeklySummaryTime })
        .onConflictDoUpdate({
          target: notificationPrefs.userId,
          set: { weeklySummaryTime: body.weeklySummaryTime, updatedAt: new Date() },
        });
      return this.readPrefs(tx, session);
    });
  }

  private async readPrefs(tx: UserTransaction, session: UserContextSession): Promise<NotificationPrefs> {
    const [row] = await tx
      .select({ weeklySummaryTime: notificationPrefs.weeklySummaryTime })
      .from(notificationPrefs)
      .where(eq(notificationPrefs.userId, session.user.id))
      .limit(1);
    // Cột `time` trả `HH:MM:SS`; hợp đồng dùng `HH:MM`.
    return NotificationPrefsSchema.parse({ weeklySummaryTime: (row?.weeklySummaryTime ?? DEFAULT_WEEKLY_SUMMARY_TIME).slice(0, 5) });
  }
}
