import type { PgBoss } from "pg-boss";
import { SYNC_TIME_ZONE } from "../job-keys.js";
import { QUEUES, type SyncScheduleJob } from "../queues.js";
import { FIXED_SLOT_TIMES } from "./slots.js";

/**
 * Một lịch pg-boss của hàng đợi `sync-schedule`; `key` phân biệt các lịch cùng hàng đợi (pg-boss chỉ
 * nhận chữ, số, `_`, `-`, `.`, `/`, nên mốc 06:00 có khoá `slot-0600`).
 */
export interface SyncScheduleDefinition {
  key: string;
  cron: string;
  data: SyncScheduleJob;
}

/** Khoá của lịch nhịp mỗi phút cho mốc trước tin sáng. */
export const MORNING_SCHEDULE_KEY = "morning";

/**
 * Bảy lịch: mỗi mốc cố định một lịch (`0 2 * * *`, `0 6 * * *`, … `0 22 * * *`, cộng lại là
 * `0 2,6,10,14,18,22 * * *`) để `data.time` mang giờ danh nghĩa, và một nhịp `* * * * *` cho mốc
 * trước tin sáng của từng người. Tất cả tính theo `Asia/Ho_Chi_Minh`.
 */
export const SYNC_SCHEDULES: readonly SyncScheduleDefinition[] = [
  ...FIXED_SLOT_TIMES.map((time) => ({
    key: `slot-${time.replace(":", "")}`,
    cron: `0 ${Number(time.slice(0, 2))} * * *`,
    data: { kind: "schedule", time } as const,
  })),
  { key: MORNING_SCHEDULE_KEY, cron: "* * * * *", data: { kind: "morning" } },
];

/**
 * Đăng ký (upsert theo `(name, key)`) các lịch của `sync-schedule` với `missed: 'once'` (worker dừng qua
 * mốc thì bù một job khi chạy lại, không mất mốc), rồi gỡ lịch cũ có khoá không còn trong danh sách.
 * Gọi mỗi lần worker khởi động: chạy lại không sinh lịch trùng. Trả khoá đã gỡ.
 */
export async function registerSyncSchedules(
  boss: PgBoss,
  schedules: readonly SyncScheduleDefinition[] = SYNC_SCHEDULES,
): Promise<string[]> {
  for (const s of schedules) {
    await boss.schedule(QUEUES.syncSchedule, s.cron, s.data, { tz: SYNC_TIME_ZONE, key: s.key, missed: "once" });
  }
  const wanted = new Set(schedules.map((s) => s.key));
  const removed: string[] = [];
  for (const existing of await boss.getSchedules(QUEUES.syncSchedule)) {
    if (wanted.has(existing.key)) continue;
    await boss.unschedule(QUEUES.syncSchedule, existing.key);
    removed.push(existing.key);
  }
  return removed;
}
