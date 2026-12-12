import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { assertRecomputeScoresJob, QUEUES, sendRecomputeDerived, type RecomputeScoresJob } from "../queues.js";
import { recomputeUserScores, type RecomputeUserScoresResult } from "../scores/recompute-user-scores.js";
import { defineHandler } from "./define-handler.js";

/**
 * Xử lý một job `recompute-scores`: kiểm dữ liệu job rồi tính lại và ghi bảng `scores` cho đúng các ngày
 * trong job (`recomputeUserScores`). Lỗi (dữ liệu job sai, đọc hay ghi DB lỗi) được ném lại để pg-boss
 * đánh dấu job thất bại và thử lại theo `QUEUE_OPTIONS`; ghi lại an toàn vì upsert theo khoá tự nhiên.
 */
export async function processRecomputeScoresJob(db: Database, data: unknown): Promise<RecomputeUserScoresResult> {
  assertRecomputeScoresJob(data);
  return recomputeUserScores(db, { userId: data.userId, dates: data.dates });
}

/**
 * Handler `recompute-scores`: tính lại điểm một người cho các ngày sinh lý có dữ liệu vừa đổi, rồi xếp
 * `recompute-derived` cùng ngày (Năng lượng đọc Hồi phục và nhu cầu ngủ vừa ghi). Gửi lỗi thì job điểm
 * thất bại và được thử lại; id cố định nên không sinh job tính lại Căng thẳng thứ hai.
 */
export const recomputeScoresHandler = defineHandler<RecomputeScoresJob>(QUEUES.recomputeScores, {}, ({ boss, database }) =>
  async (jobs: Job<RecomputeScoresJob>[]) => {
    for (const job of jobs) {
      try {
        const { recomputedDays, savedRows, deletedRows, userGone } = await processRecomputeScoresJob(database.db, job.data);
        console.log(
          `[worker] recompute-scores: job ${job.id} xong ${recomputedDays} ngày, ghi ${savedRows} dòng, xoá ${deletedRows} dòng`,
        );
        if (userGone) continue;
        const derivedJobId = await sendRecomputeDerived(boss, { userId: job.data.userId, dates: job.data.dates }, { scoresJobId: job.id });
        console.log(`[worker] recompute-scores: job ${job.id} xếp recompute-derived ${derivedJobId ?? "(đã có)"}`);
      } catch (err) {
        console.error(
          `[worker] recompute-scores: job ${job.id} lỗi: ${err instanceof Error ? err.message : String(err)}`,
        );
        throw err;
      }
    }
  },
);
