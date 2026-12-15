import type { PipeTransform } from "@nestjs/common";
import {
  DEFAULT_WEEKLY_SUMMARY_TIME,
  isJournalReminderTime,
  JOURNAL_REMINDER,
  LocalDateSchema,
  WEEKLY_SUMMARY_LIST_MAX,
  WeeklySummaryTimeSchema,
} from "@kinetiq/contracts";
import { z } from "zod";
import { shiftDate } from "../today/today-date.js";
import { journalBadRequest, journalValidationException } from "./journal-body.pipe.js";

// Tham số và thân của route tổng kết tuần, cảnh báo chủ động và giờ tổng kết tuần (`/api/me/*`).

/** Số tuần mặc định của `GET /api/me/weekly-summaries`. */
export const WEEKLY_SUMMARY_LIST_DEFAULT = 4;
/** Khoảng ngày tối đa của `GET /api/me/proactive-alerts` (gồm hai đầu). */
export const PROACTIVE_ALERT_RANGE_DAYS_MAX = 90;

export const WEEKLY_LIMIT_MESSAGE = `limit phải là số nguyên từ 1 đến ${WEEKLY_SUMMARY_LIST_MAX}.`;
export const PROACTIVE_ALERT_RANGE_MESSAGE = `Khoảng ngày cần from và to dạng YYYY-MM-DD, from không sau to, tối đa ${PROACTIVE_ALERT_RANGE_DAYS_MAX} ngày.`;
/** Cùng khoảng chọn giờ với lời nhắc nhật ký: 18:00–23:30, bước 15 phút. */
export const WEEKLY_SUMMARY_TIME_MESSAGE = `Giờ tổng kết tuần phải từ ${JOURNAL_REMINDER.earliest} đến ${JOURNAL_REMINDER.latest}, theo bước ${JOURNAL_REMINDER.stepMinutes} phút (ví dụ ${DEFAULT_WEEKLY_SUMMARY_TIME}).`;

/** `GET /api/me/notification-prefs`: giờ sinh tổng kết tuần vào Chủ nhật (giờ Việt Nam), mặc định 21:00. */
export const NotificationPrefsSchema = z
  .object({ weeklySummaryTime: WeeklySummaryTimeSchema })
  .meta({ id: "NotificationPrefs" });
export type NotificationPrefs = z.infer<typeof NotificationPrefsSchema>;

/** `PATCH /api/me/notification-prefs`: đổi giờ tổng kết tuần; 18:00–23:30, bước 15 phút. */
export const PatchNotificationPrefsRequestSchema = z
  .object({
    weeklySummaryTime: WeeklySummaryTimeSchema.refine(isJournalReminderTime, { message: WEEKLY_SUMMARY_TIME_MESSAGE }),
  })
  .strict()
  .meta({ id: "PatchNotificationPrefsRequest" });
export type PatchNotificationPrefsRequest = z.infer<typeof PatchNotificationPrefsRequestSchema>;

/** Kiểm query `?limit` (mặc định 4, tối đa 12). Tham số khác bị bỏ qua. */
export class WeeklyLimitQueryPipe implements PipeTransform<unknown, number> {
  transform(value: unknown): number {
    const raw = ((value ?? {}) as Record<string, unknown>).limit;
    if (raw === undefined) return WEEKLY_SUMMARY_LIST_DEFAULT;
    const limit = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    if (!Number.isInteger(limit) || limit < 1 || limit > WEEKLY_SUMMARY_LIST_MAX) {
      throw journalBadRequest([{ path: "limit", message: WEEKLY_LIMIT_MESSAGE }]);
    }
    return limit;
  }
}

export interface AlertDateRange {
  from: string;
  to: string;
}

/** Kiểm query `?from&to` của cảnh báo chủ động: hai ngày hợp lệ, `from` không sau `to`, tối đa 90 ngày. */
export class ProactiveAlertRangeQueryPipe implements PipeTransform<unknown, AlertDateRange> {
  transform(value: unknown): AlertDateRange {
    const query = (value ?? {}) as Record<string, unknown>;
    const from = LocalDateSchema.safeParse(query.from);
    const to = LocalDateSchema.safeParse(query.to);
    if (!from.success || !to.success || from.data > to.data || shiftDate(from.data, PROACTIVE_ALERT_RANGE_DAYS_MAX - 1) < to.data) {
      throw journalBadRequest([{ path: "from", message: PROACTIVE_ALERT_RANGE_MESSAGE }]);
    }
    return { from: from.data, to: to.data };
  }
}

/** Kiểm thân `PATCH /api/me/notification-prefs`; trường lạ (như `userId`) là 400. */
export class PatchNotificationPrefsBodyPipe implements PipeTransform<unknown, PatchNotificationPrefsRequest> {
  transform(value: unknown): PatchNotificationPrefsRequest {
    const result = PatchNotificationPrefsRequestSchema.safeParse(value);
    if (result.success) return result.data;
    throw journalValidationException(result.error.issues);
  }
}
