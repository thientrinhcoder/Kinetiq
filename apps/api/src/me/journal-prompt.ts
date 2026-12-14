// Quy tắc ngày nhật ký và lời nhắc, hàm thuần theo giờ Asia/Ho_Chi_Minh (UTC+7, không có giờ mùa hè).
// Ngày nhật ký là ngày lịch giờ Việt Nam, nhưng từ 00:00 tới 03:59 vẫn tính là ngày hôm trước: người thức khuya
// ghi nhật ký cho ngày vừa qua.
import { JOURNAL_LIMITS, type JournalDayStatus, type JournalPrompt, type JournalSettings } from "@kinetiq/contracts";
import { shiftDate } from "../today/today-date.js";

/** Giờ bắt đầu ngày nhật ký mới; trước giờ này vẫn ghi cho hôm qua. */
export const JOURNAL_DAY_START = "04:00";

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Ngày lịch `YYYY-MM-DD` và giờ `HH:MM` giờ Việt Nam tại thời điểm `now`. */
export function vietnamClock(now: Date): { date: string; time: string } {
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
}

/** Ngày nhật ký hiện tại: hôm nay giờ Việt Nam, hoặc hôm qua khi chưa tới 04:00. */
export function currentJournalDate(now: Date): string {
  const { date, time } = vietnamClock(now);
  return time < JOURNAL_DAY_START ? shiftDate(date, -1) : date;
}

/**
 * Khoảng ngày được ghi hoặc bỏ qua: không sau ngày nhật ký hiện tại, không lùi quá 60 ngày so với ngày đó.
 */
export function writableJournalRange(now: Date): { min: string; max: string } {
  const max = currentJournalDate(now);
  return { min: shiftDate(max, -JOURNAL_LIMITS.backfillDaysMax), max };
}

export interface JournalPromptInput {
  now: Date;
  settings: JournalSettings;
  /** Trạng thái hôm nay và hôm qua theo ngày lịch giờ Việt Nam. */
  today: JournalDayStatus;
  yesterday: JournalDayStatus;
}

/** Hai ngày lịch mà `journalPrompt` cần trạng thái. */
export function journalPromptDates(now: Date): { today: string; yesterday: string } {
  const { date } = vietnamClock(now);
  return { today: date, yesterday: shiftDate(date, -1) };
}

/**
 * Lời nhắc khi mở app:
 * - tắt tự hiện thì không nhắc gì;
 * - 00:00–03:59: form cuối ngày cho hôm qua nếu hôm qua còn trống;
 * - từ giờ nhắc tới 23:59: form cuối ngày cho hôm nay nếu hôm nay còn trống;
 * - từ 04:00 tới trước giờ nhắc: thẻ điền bù hôm qua nếu hôm qua còn trống (chưa điền, chưa bỏ qua).
 * Giờ nhắc trước 04:00 (ví dụ 01:00) nghĩa là nhắc sau nửa đêm cho ngày vừa qua: khung 00:00–03:59 đã phủ việc
 * đó, nên cả ngày từ 04:00 là khung điền bù.
 */
export function journalPrompt({ now, settings, today, yesterday }: JournalPromptInput): JournalPrompt {
  if (!settings.autoPrompt) return null;
  const { date, time } = vietnamClock(now);
  const previous = shiftDate(date, -1);
  if (time < JOURNAL_DAY_START) return yesterday === "empty" ? { kind: "evening", date: previous } : null;
  if (settings.reminderTime >= JOURNAL_DAY_START && time >= settings.reminderTime) {
    return today === "empty" ? { kind: "evening", date } : null;
  }
  return yesterday === "empty" ? { kind: "backfill", date: previous } : null;
}
