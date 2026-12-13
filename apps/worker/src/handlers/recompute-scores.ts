import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { recomputeUserStress } from "../derived/recompute-user-derived.js";
import { assertRecomputeScoresJob, QUEUES, sendRecomputeDerived, type RecomputeScoresJob } from "../queues.js";
import { recomputeUserScores, type RecomputeUserScoresResult } from "../scores/recompute-user-scores.js";
import { defineHandler } from "./define-handler.js";

/**
 * Xử lý một job `recompute-scores`: kiểm dữ liệu job, tính lại Căng thẳng của các ngày đó (và ngày sau) vào
 * `derived_days`, rồi tính lại và ghi bảng `scores` (`recomputeUserScores`). Căng thẳng đi trước vì Sẵn sàng
 * tập ngày D đọc Căng thẳng ngày D − 1, còn Căng thẳng không đọc điểm nên không có vòng phụ thuộc; Năng lượng
 * (đọc Hồi phục) tính sau, ở job `recompute-derived`. Lỗi (dữ liệu job sai, đọc hay ghi DB lỗi) được ném lại
 * để pg-boss đánh dấu job thất bại và thử lại theo `QUEUE_OPTIONS`; ghi lại an toàn vì upsert theo khoá tự nhiên.
 */
export async function processRecomputeScoresJob(
  db: Database,
  data: unknown,
  now: Date = new Date(),
): Promise<RecomputeUserScoresResult> {
  assertRecomputeScoresJob(data);
  const stress = await recomputeUserStress(db, { userId: data.userId, dates: data.dates }, { now });
  if (stress.userGone) return { recomputedDays: 0, savedRows: 0, deletedRows: 0, userGone: true };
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
        const derivedJobId = await sendRecomputeDerived(boss, { userId: job.data.userId, dates: job.data.dates }, { afterJobId: job.id });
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
