import { z } from "zod";
import { IntensityWeekSchema, RecommendationAlertCodeSchema, TrainingChecklistSchema, ZoneGuidanceSchema } from "./advice.js";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { HABIT_IMPACT, HABIT_METRICS, HabitImpactSchema } from "./habit-impact.js";
import { JournalTimeOfDaySchema } from "./journal.js";

// Tổng kết tuần Thứ Hai–Chủ nhật (bảng `weekly_summaries`, Spec §10.10): worker lưu mỗi Chủ nhật đúng
// `notification_prefs.weekly_summary_time` (mặc định 21:00 giờ Việt Nam), chạy lại không tạo dòng trùng. Chữ tin
// Telegram dựng sẵn từ cùng số; không có xét nghiệm, ghi chú tự do hay mục nhật ký riêng tư.

/** Giờ chạy tổng kết tuần mặc định khi người dùng chưa có dòng `notification_prefs`. */
export const DEFAULT_WEEKLY_SUMMARY_TIME = "21:00";

/** Giờ đặt tổng kết tuần `HH:MM`, giờ Việt Nam, chạy vào Chủ nhật. */
export const WeeklySummaryTimeSchema = JournalTimeOfDaySchema;

const DAY_MS = 86_400_000;
const dayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
/** Thứ trong tuần theo ISO: Thứ Hai 1 … Chủ nhật 7. */
const isoWeekday = (date: string): number => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Trung bình tuần này so với tuần trước; `null` khi tuần đó không có điểm nào. */
export const WeeklyAverageSchema = z
  .object({ thisWeek: z.number().nullable(), lastWeek: z.number().nullable() })
  .strict()
  .meta({ id: "WeeklyAverage" });
export type WeeklyAverage = z.infer<typeof WeeklyAverageSchema>;

/** Một mã cảnh báo §9 đã bật trong tuần, kèm các ngày bật (tăng dần, không trùng). */
export const WeeklyAlertSchema = z
  .object({
    code: RecommendationAlertCodeSchema,
    dates: z
      .array(LocalDateSchema)
      .min(1)
      .refine((dates) => dates.every((d, i) => i === 0 || dates[i - 1]! < d), {
        message: "dates phải tăng dần và không trùng",
      }),
  })
  .strict()
  .meta({ id: "WeeklyAlert" });
export type WeeklyAlert = z.infer<typeof WeeklyAlertSchema>;

/**
 * Tổng kết một tuần. `averages` là Hồi phục, Giấc ngủ (điểm) và HRV (ms). `strainTotal` là tổng Strain bảy ngày,
 * `null` khi không ngày nào có điểm. `intensityWeek` là phút cường độ tuần (vùng 2–5) tính tới Chủ nhật, kèm phút
 * từng vùng. `habits` chỉ gồm tối
 * đa hai thói quen có chỉ số `clear`.
 */
export const WeeklySummarySchema = z
  .object({
    weekStart: LocalDateSchema,
    weekEnd: LocalDateSchema,
    generatedAt: IsoDateTimeSchema,
    averages: z
      .object({ recovery: WeeklyAverageSchema, sleep: WeeklyAverageSchema, hrv: WeeklyAverageSchema })
      .strict(),
    strainTotal: z.number().nonnegative().nullable(),
    intensityWeek: IntensityWeekSchema.nullable(),
    /** Vùng tim nên tập tuần sau theo mục tiêu thể lực và phân bố vùng của tuần này; vắng ở tổng kết cũ. */
    zoneGuidance: ZoneGuidanceSchema.nullable().optional(),
    /** Bảng kiểm liều tập của cả tuần theo mục tiêu thể lực; vắng ở tổng kết cũ. */
    checklist: TrainingChecklistSchema.nullable().optional(),
    journalDaysFilled: z.number().int().min(0).max(7),
    habits: z
      .array(HabitImpactSchema)
      .max(HABIT_IMPACT.maxInAdvice)
      .refine((list) => list.every((h) => HABIT_METRICS.some((m) => h.metrics[m].status === "clear")), {
        message: "tổng kết tuần chỉ nhận thói quen có chỉ số clear",
      }),
    alerts: z
      .array(WeeklyAlertSchema)
      .refine((list) => new Set(list.map((a) => a.code)).size === list.length, { message: "mỗi mã cảnh báo một dòng" }),
    messageText: z.string().min(1),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (isoWeekday(s.weekStart) !== 1) {
      ctx.addIssue({ code: "custom", path: ["weekStart"], message: "weekStart phải là Thứ Hai" });
    }
    if (dayNumber(s.weekEnd) - dayNumber(s.weekStart) !== 6) {
      ctx.addIssue({ code: "custom", path: ["weekEnd"], message: "weekEnd phải là Chủ nhật cùng tuần (weekStart + 6 ngày)" });
    }
    if (s.intensityWeek !== null && s.intensityWeek.weekStart !== s.weekStart) {
      ctx.addIssue({ code: "custom", path: ["intensityWeek", "weekStart"], message: "intensityWeek phải cùng tuần" });
    }
    if (s.checklist != null && s.checklist.weekStart !== s.weekStart) {
      ctx.addIssue({ code: "custom", path: ["checklist", "weekStart"], message: "checklist phải cùng tuần" });
    }
    for (const [i, alert] of s.alerts.entries()) {
      if (alert.dates.some((d) => d < s.weekStart || d > s.weekEnd)) {
        ctx.addIssue({ code: "custom", path: ["alerts", i, "dates"], message: "ngày cảnh báo phải nằm trong tuần" });
      }
    }
  })
  .meta({ id: "WeeklySummary" });
export type WeeklySummary = z.infer<typeof WeeklySummarySchema>;

/** Số tuần tối đa một lần đọc. */
export const WEEKLY_SUMMARY_LIST_MAX = 12;

/** `GET /api/me/weekly-summaries?limit=4`: tuần mới nhất ở đầu. */
export const WeeklySummaryListResponseSchema = z
  .object({
    summaries: z
      .array(WeeklySummarySchema)
      .max(WEEKLY_SUMMARY_LIST_MAX)
      .refine((list) => list.every((s, i) => i === 0 || list[i - 1]!.weekStart > s.weekStart), {
        message: "summaries phải sắp tuần mới nhất trước, không trùng tuần",
      }),
  })
  .meta({ id: "WeeklySummaryListResponse" });
export type WeeklySummaryListResponse = z.infer<typeof WeeklySummaryListResponseSchema>;
