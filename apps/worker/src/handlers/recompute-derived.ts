import type { Database } from "@kinetiq/db";
import type { Job } from "pg-boss";
import { recomputeUserDerived, type RecomputeUserDerivedResult } from "../derived/recompute-user-derived.js";
import { stressDatesFor, vnDateOf } from "../derived/derived-compute.js";
import { assertRecomputeDerivedJob, QUEUES, type RecomputeDerivedJob } from "../queues.js";
import { defineHandler } from "./define-handler.js";

/**
 * Xử lý một job `recompute-derived`: Căng thẳng tính lại các ngày đổi (và ngày sau, phần đêm), Năng lượng
 * tuần tự từ ngày sớm nhất đổi tới hôm nay. Lỗi được ném lại để pg-boss thử lại theo `QUEUE_OPTIONS`.
 */
export async function processRecomputeDerivedJob(
  db: Database,
  data: unknown,
  now: Date = new Date(),
): Promise<RecomputeUserDerivedResult> {
  assertRecomputeDerivedJob(data);
  const dates = [...data.dates].sort();
  const today = vnDateOf(now);
  return recomputeUserDerived(
    db,
    { userId: data.userId, stressDates: stressDatesFor(dates, today), energyFrom: dates[0]!, full: data.full === true },
    { now },
  );
}

/** Handler `recompute-derived`: tính lại Căng thẳng và Năng lượng một người sau khi điểm đã tính lại. */
export const recomputeDerivedHandler = defineHandler<RecomputeDerivedJob>(QUEUES.recomputeDerived, {}, ({ database }) =>
  async (jobs: Job<RecomputeDerivedJob>[]) => {
    for (const job of jobs) {
      try {
        const r = await processRecomputeDerivedJob(database.db, job.data);
        console.log(
          `[worker] recompute-derived: job ${job.id} xong ${r.range ? `${r.range.begin}…${r.range.today}` : "không có mẫu"}, ` +
            `Căng thẳng ghi ${r.stress.written} xoá ${r.stress.deleted}, Năng lượng ghi ${r.energy.written} xoá ${r.energy.deleted}` +
            (r.invalid.length > 0 ? `, ${r.invalid.length} ngày không qua schema` : ""),
        );
        for (const bad of r.invalid) console.error(`[worker] recompute-derived: ${bad.kind} ${bad.date} không hợp lệ: ${bad.message}`);
      } catch (err) {
        console.error(`[worker] recompute-derived: job ${job.id} lỗi: ${err instanceof Error ? err.message : String(err)}`);
        throw err;
      }
    }
  },
);
