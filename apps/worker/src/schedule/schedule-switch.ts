// Công tắc tắt lịch đồng bộ khi chạy thử worker: `KINETIQ_WORKER_DISABLE_SCHEDULE=1` để worker không đăng ký lịch
// `sync-schedule`, không chạy bộ lập lịch cron của pg-boss và không nhận job nhịp, nên không tự gọi Garmin theo
// giờ. Các hàng đợi còn lại (`sync-user`, tính lại điểm, tính lại lịch sử, nạp lịch sử) vẫn chạy như thường.
import type { ConstructorOptions } from "pg-boss";
import type { HandlerRegistration } from "../handlers/define-handler.js";
import { QUEUES } from "../queues.js";

export const DISABLE_SCHEDULE_ENV = "KINETIQ_WORKER_DISABLE_SCHEDULE";

const TRUE_VALUES = new Set(["1", "true"]);

/** `1` hoặc `true` (không phân biệt hoa thường) là tắt lịch; bỏ trống hoặc giá trị khác là bật. */
export function isScheduleDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return TRUE_VALUES.has(env[DISABLE_SCHEDULE_ENV]?.trim().toLowerCase() ?? "");
}

/** Handler worker sẽ nhận job: bỏ `sync-schedule` khi tắt lịch. */
export function handlersFor(handlers: readonly HandlerRegistration[], scheduleDisabled: boolean): HandlerRegistration[] {
  return handlers.filter((h) => !(scheduleDisabled && h.queue === QUEUES.syncSchedule));
}

/** Tuỳ chọn pg-boss thêm vào khi tắt lịch: không chạy cron nên các lịch đã lưu trong DB không sinh job nhịp từ tiến trình này. */
export function bossOverridesFor(scheduleDisabled: boolean): ConstructorOptions {
  return scheduleDisabled ? { schedule: false } : {};
}
