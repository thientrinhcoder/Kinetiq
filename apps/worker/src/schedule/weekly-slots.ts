// Hàm thuần chọn người đến hạn tổng kết tuần (Spec §10.10) ở một nhịp của lịch mỗi phút, giờ Asia/Ho_Chi_Minh. Không
// đọc đồng hồ hệ thống: thời điểm truyền qua tham số, nên test và lệnh giả lập dùng chung.
import { DEFAULT_WEEKLY_SUMMARY_TIME } from "@kinetiq/contracts";
import { addDays, localDateOf, zonedInstant } from "./slots.js";

/** Trạng thái tổng kết tuần của một người ở nhịp đang xét. */
export interface WeeklySummaryCandidate {
  userId: string;
  /** `notification_prefs.weekly_summary_time` (`HH:MM` hoặc `HH:MM:SS`); `null` khi chưa có dòng cài đặt (dùng 21:00). */
  weeklySummaryTime: string | null;
  /** Đã có dòng `weekly_summaries` cho tuần đang kết thúc chưa. */
  hasSummary: boolean;
}

/** Một tổng kết tuần cần sinh. */
export interface DueWeeklySummary {
  userId: string;
  /** Thứ Hai đầu tuần `YYYY-MM-DD`. */
  weekStart: string;
}

/**
 * Thứ Hai của tuần kết thúc hôm nay khi `at` rơi vào Chủ nhật giờ Việt Nam; ngày khác trả `null` (không cần đọc DB).
 */
export function weeklySummaryWeekStart(at: Date): string | null {
  if (Number.isNaN(at.getTime())) throw new Error("Mốc không hợp lệ");
  const today = localDateOf(at);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Chủ nhật
  return weekday === 0 ? addDays(today, -6) : null;
}

/**
 * Người đến hạn ở nhịp `at`: hôm nay là Chủ nhật, đã tới giờ đặt (tính tới phút) và chưa có tổng kết của tuần. Nhịp
 * đúng phút giờ đặt sinh ngay; worker lỡ nhịp (tắt lúc 21:00, bật lại 21:20) thì nhịp đầu tiên sau đó trong cùng
 * Chủ nhật vẫn sinh. Sang Thứ Hai thì thôi, không bù tuần cũ.
 */
export function dueWeeklySummaries(candidates: readonly WeeklySummaryCandidate[], at: Date): DueWeeklySummary[] {
  const weekStart = weeklySummaryWeekStart(at);
  if (weekStart === null) return [];
  const sunday = addDays(weekStart, 6);
  const now = Math.floor(at.getTime() / 60_000) * 60_000;
  return candidates.flatMap((c) => {
    if (c.hasSummary) return [];
    const due = zonedInstant(sunday, c.weeklySummaryTime ?? DEFAULT_WEEKLY_SUMMARY_TIME).getTime();
    return due <= now ? [{ userId: c.userId, weekStart }] : [];
  });
}

/** Khoá chống trùng của job tổng kết tuần: `<user>:<Thứ Hai>:weekly`. */
export function weeklySummaryJobKey(userId: string, weekStart: string): string {
  if (!userId.trim() || !weekStart.trim()) throw new Error("Khoá tổng kết tuần cần userId và tuần");
  return `${userId}:${weekStart}:weekly`;
}
