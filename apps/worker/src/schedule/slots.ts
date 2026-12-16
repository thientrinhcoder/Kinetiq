// Hàm thuần tính mốc đồng bộ theo lịch (giờ Asia/Ho_Chi_Minh). Không đọc đồng hồ hệ thống: mọi hàm
// nhận thời điểm qua tham số, nên lệnh preview, simulate và test giả lập đồng hồ dùng chung.
import type { SyncTarget } from "@kinetiq/db";
import { formatSlot, syncUserKey } from "../job-keys.js";

/** Sáu mốc cố định mỗi ngày, giờ Việt Nam. */
export const FIXED_SLOT_TIMES = ["02:00", "06:00", "10:00", "14:00", "18:00", "22:00"] as const;

/**
 * Lượt đồng bộ buổi sáng chạy trước `morning_time` bao nhiêu phút. `morning_time` là giờ đồng bộ và sinh khuyến nghị
 * buổi sáng (mặc định 06:25), nên lượt chạy đúng giờ đó; job sinh khuyến nghị xếp ngay sau lượt đồng bộ.
 */
export const MORNING_LEAD_MINUTES = 0;

/** Nhịp mỗi phút còn gửi job buổi sáng muộn tối đa bao nhiêu phút sau mốc (nhịp bù, lần thử lại muộn). */
export const MORNING_CATCH_UP_MINUTES = 15;

/** `sync_runs.trigger` của job theo lịch. */
export type PlannedTrigger = "schedule" | "morning";

/** Một job đồng bộ dự kiến của một người. */
export interface PlannedSlot {
  userId: string;
  source: SyncTarget["source"];
  /** Mốc giờ Việt Nam dạng `2026-12-09T06:45+07:00` (`formatSlot`). */
  slot: string;
  trigger: PlannedTrigger;
}

const MINUTE_MS = 60_000;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;
const OFFSET = /([+-])(\d{2}):(\d{2})$/;

/** Kiểm và tách ngày `YYYY-MM-DD` (phải là ngày có thật). */
function parseDate(date: string): [number, number, number] {
  const match = DATE.exec(date);
  if (!match) throw new Error(`Ngày không hợp lệ "${date}" (cần YYYY-MM-DD)`);
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) {
    throw new Error(`Ngày không hợp lệ "${date}" (cần YYYY-MM-DD)`);
  }
  return [y, m, d];
}

/** Tách giờ `HH:MM` hoặc `HH:MM:SS` (giây bị bỏ: mốc tính tới phút). */
function parseTime(time: string): [number, number] {
  const match = TIME.exec(time);
  if (!match) throw new Error(`Giờ không hợp lệ "${time}" (cần HH:MM hoặc HH:MM:SS)`);
  return [Number(match[1]), Number(match[2])];
}

/** Độ lệch múi giờ (phút) của lịch tại một thời điểm, đọc từ `formatSlot`. */
function offsetMinutes(at: Date): number {
  const match = OFFSET.exec(formatSlot(at));
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
}

/** Thời điểm của giờ `time` ngày `date` theo giờ Việt Nam. */
export function zonedInstant(date: string, time: string): Date {
  const [y, m, d] = parseDate(date);
  const [hh, mm] = parseTime(time);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const first = wall - offsetMinutes(new Date(wall)) * MINUTE_MS;
  // Lượt thứ hai cho múi có giờ mùa hè; Asia/Ho_Chi_Minh cố định +07:00 nên hai lượt như nhau.
  return new Date(wall - offsetMinutes(new Date(first)) * MINUTE_MS);
}

/** Ngày `YYYY-MM-DD` giờ Việt Nam của một thời điểm. */
export function localDateOf(at: Date): string {
  return formatSlot(at).slice(0, 10);
}

/** Cộng `days` ngày vào ngày `YYYY-MM-DD`. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = parseDate(date);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Mốc đồng bộ buổi sáng của ngày `date`: `date` + `morningTime` − `MORNING_LEAD_MINUTES` (hiện 0), tức đúng giờ người
 * dùng đặt: 06:25 → 06:25, 07:00 → 07:00.
 */
export function morningSlotFor(morningTime: string, date: string): Date {
  return new Date(zonedInstant(date, morningTime).getTime() - MORNING_LEAD_MINUTES * MINUTE_MS);
}

/**
 * Mốc danh nghĩa của một job nhịp mốc cố định: lần gần nhất giờ `time` (giờ Việt Nam) không muộn hơn
 * `at`. Job đúng giờ (`createdOn` 06:00:03) cho 06:00 cùng ngày; job bù sau nửa đêm của mốc 22:00
 * (`missed: 'once'`, tạo 00:30) cho 22:00 hôm trước, không lấy phút lúc bù.
 */
export function nominalFixedSlot(at: Date, time: string): Date {
  if (Number.isNaN(at.getTime())) throw new Error("Mốc không hợp lệ");
  const today = localDateOf(at);
  const slot = zonedInstant(today, time);
  return slot.getTime() <= at.getTime() ? slot : zonedInstant(addDays(today, -1), time);
}

/** Mốc `at` có rơi đúng một mốc cố định (02:00, 06:00, …) không. */
export function isFixedSlotInstant(at: Date): boolean {
  const date = localDateOf(at);
  return FIXED_SLOT_TIMES.some((time) => zonedInstant(date, time).getTime() === at.getTime());
}

/**
 * Job dự kiến cho buổi sáng và 6 mốc của ngày `date`: mỗi người 7 job, sắp theo người rồi theo mốc. Mốc buổi sáng
 * trùng một mốc cố định (giờ 06:00) được gộp vào job mốc cố định: người đó còn 6 job, để không có hai lần đồng bộ
 * cùng lúc.
 */
export function plannedSlotsForDay(targets: readonly SyncTarget[], date: string): PlannedSlot[] {
  parseDate(date);
  const fixed = FIXED_SLOT_TIMES.map((time) => zonedInstant(date, time));
  const planned = targets.flatMap((target) => {
    const morning = morningSlotFor(target.morningTime, date);
    const slots: { at: Date; trigger: PlannedTrigger }[] = [
      ...fixed.map((at) => ({ at, trigger: "schedule" as const })),
      ...(isFixedSlotInstant(morning) ? [] : [{ at: morning, trigger: "morning" as const }]),
    ];
    return slots.map(({ at, trigger }) => ({ userId: target.userId, source: target.source, at, trigger }));
  });
  planned.sort(
    (a, b) =>
      a.userId.localeCompare(b.userId) ||
      a.source.localeCompare(b.source) ||
      a.at.getTime() - b.at.getTime() ||
      a.trigger.localeCompare(b.trigger),
  );
  return planned.map(({ at, ...rest }) => ({ ...rest, slot: formatSlot(at) }));
}

/**
 * Job buổi sáng đến hạn ở nhịp `at`: người có mốc buổi sáng (`morningSlotFor`) nằm trong
 * `(at − MORNING_CATCH_UP_MINUTES, at]` (tính tới phút). Nhịp mỗi phút gửi đúng phút của mốc; cửa sổ 15 phút để nhịp
 * bù (`missed: 'once'`) hay lần thử lại muộn vẫn gửi được. Gửi lại trong cửa sổ không sinh job trùng nhờ id cố định.
 */
export function dueMorningSlots(targets: readonly SyncTarget[], at: Date): PlannedSlot[] {
  if (Number.isNaN(at.getTime())) throw new Error("Mốc không hợp lệ");
  const now = Math.floor(at.getTime() / MINUTE_MS) * MINUTE_MS;
  const earliest = now - MORNING_CATCH_UP_MINUTES * MINUTE_MS;
  const today = localDateOf(at);
  // Mốc của hôm qua (giờ 23:46–23:59 bù sau nửa đêm), hôm nay, hoặc ngày mai khi mốc lùi qua nửa đêm.
  const dates = [addDays(today, -1), today, addDays(today, 1)];
  const due: PlannedSlot[] = [];
  for (const target of targets) {
    for (const date of dates) {
      const slot = morningSlotFor(target.morningTime, date).getTime();
      // Mốc trùng mốc cố định đã có job của nhịp cố định; không gửi thêm.
      if (slot <= now && slot > earliest && !isFixedSlotInstant(new Date(slot))) {
        due.push({ userId: target.userId, source: target.source, slot: formatSlot(new Date(slot)), trigger: "morning" });
      }
    }
  }
  return due;
}

/** Job mốc cố định của mọi người ở mốc `slotAt`. */
export function fixedSlotJobs(targets: readonly SyncTarget[], slotAt: Date): PlannedSlot[] {
  const slot = formatSlot(slotAt);
  return targets.map((t) => ({ userId: t.userId, source: t.source, slot, trigger: "schedule" }));
}

/**
 * Khoá chống trùng của job theo lịch: `<user>:<mốc>` cho mốc cố định, `<user>:<mốc>:morning` cho mốc buổi sáng
 * (mốc buổi sáng trùng mốc cố định không sinh job, xem `plannedSlotsForDay`).
 */
export function plannedJobKey(planned: Pick<PlannedSlot, "userId" | "slot" | "trigger">): string {
  const key = syncUserKey(planned.userId, planned.slot);
  return planned.trigger === "morning" ? `${key}:morning` : key;
}
