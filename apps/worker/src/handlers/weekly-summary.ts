import type { WeeklySummary } from "@kinetiq/contracts";
import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { assertWeeklySummaryJob, QUEUES, type WeeklySummaryJob } from "../queues.js";
import { generateWeeklySummary } from "../weekly/weekly-summary-store.js";
import { errorText } from "../error-text.js";
import { defineHandler } from "./define-handler.js";

/**
 * Xử lý một job `weekly-summary`: dựng và upsert tổng kết tuần theo `(user_id, week_start)`, nên chạy lại cùng tuần
 * không thêm dòng. Chưa gửi Telegram; chữ tin chỉ được lưu. Lỗi được ném lại để pg-boss thử lại theo `QUEUE_OPTIONS`.
 */
export async function processWeeklySummaryJob(db: Database, data: unknown, now: Date = new Date()): Promise<WeeklySummary> {
  assertWeeklySummaryJob(data);
  return generateWeeklySummary(db, data.userId, data.weekStart, now);
}

/** Handler `weekly-summary`. */
export const weeklySummaryHandler = defineHandler<WeeklySummaryJob>(QUEUES.weeklySummary, {}, ({ database }) =>
  async (jobs: Job<WeeklySummaryJob>[]) => {
    for (const job of jobs) {
      try {
        const s = await processWeeklySummaryJob(database.db, job.data);
        console.log(`[worker] weekly-summary: job ${job.id} lưu tuần ${s.weekStart}…${s.weekEnd}`);
      } catch (err) {
        // Không ghi `message`: lỗi upsert kèm tham số (số sức khoẻ, chữ tin).
        console.error(`[worker] weekly-summary: job ${job.id} lỗi: ${errorText(err)}`);
        throw err;
      }
    }
  },
);
