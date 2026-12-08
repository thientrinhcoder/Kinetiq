import { recomputeScores } from "@kinetiq/scoring";
import type { Job } from "pg-boss";
import { assertRecomputeScoresJob, QUEUES, type RecomputeScoresJob } from "../queues.js";
import { defineHandler } from "./define-handler.js";

/**
 * Xử lý một job `recompute-scores`: kiểm dữ liệu job rồi gọi `recomputeScores` của `@kinetiq/scoring`
 * cho đúng các ngày trong job. Lỗi (dữ liệu job sai, tính điểm lỗi) được ném lại để pg-boss đánh dấu
 * job thất bại và thử lại theo `QUEUE_OPTIONS`.
 */
export async function processRecomputeScoresJob(data: unknown): Promise<{ recomputedDays: number }> {
  assertRecomputeScoresJob(data);
  return recomputeScores({ userId: data.userId, dates: data.dates });
}

/** Handler `recompute-scores`: tính lại điểm một người cho các ngày sinh lý có dữ liệu vừa đổi. */
export const recomputeScoresHandler = defineHandler<RecomputeScoresJob>(QUEUES.recomputeScores, {}, () =>
  async (jobs: Job<RecomputeScoresJob>[]) => {
    for (const job of jobs) {
      try {
        const { recomputedDays } = await processRecomputeScoresJob(job.data);
        console.log(`[worker] recompute-scores: job ${job.id} xong ${recomputedDays} ngày`);
      } catch (err) {
        console.error(
          `[worker] recompute-scores: job ${job.id} lỗi: ${err instanceof Error ? err.message : String(err)}`,
        );
        throw err;
      }
    }
  },
);
