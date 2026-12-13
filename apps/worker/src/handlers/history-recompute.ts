import type { Job } from "pg-boss";
import { QUEUES, type RecomputeHistoryJob } from "../queues.js";
import { resolveHistoryAlgoVersion } from "../scores/history-algo-version.js";
import { processRecomputeHistoryJob } from "../scores/history-recompute.js";
import { defineHandler } from "./define-handler.js";

/** Số job chạy cùng lúc trên một worker: mỗi lô đọc 45 ngày dữ liệu, giữ nhỏ để không chiếm pool. */
export const HISTORY_RECOMPUTE_CONCURRENCY = 2;

/**
 * Handler `recompute-history`: mỗi job một lô 14 ngày của một người (`processRecomputeHistoryJob`).
 * Lỗi được ném lại để pg-boss thử lại đúng lô đó theo `QUEUE_OPTIONS`; worker bị giết giữa lô thì
 * heartbeat dừng và pg-boss thử lại job sau khoảng một phút. Phiên bản worker tính được chốt lúc đăng
 * ký (biến dev sai thì worker không khởi động). Mỗi người chỉ có một lô đang chờ hoặc
 * chạy tại một thời điểm (lô kế xếp sau khi lô này xong), nên job song song là của người khác nhau.
 */
export const recomputeHistoryHandler = defineHandler<RecomputeHistoryJob>(
  QUEUES.recomputeHistory,
  { localConcurrency: HISTORY_RECOMPUTE_CONCURRENCY },
  ({ boss, database }) => {
    const currentVersion = resolveHistoryAlgoVersion();
    return async (jobs: Job<RecomputeHistoryJob>[]) => {
      for (const job of jobs) {
        try {
          const result = await processRecomputeHistoryJob(database.db, boss, job.data, { currentVersion, jobId: job.id });
          if (result.status === "stale") {
            console.warn(
              `[recompute-history] job ${job.id} của phiên bản ${result.jobVersion}, worker đang tính ${result.currentVersion}: bỏ qua`,
            );
            continue;
          }
          console.log(
            `[recompute-history] job ${job.id} ${job.data.cursorDate}…${job.data.toDate} v${job.data.algoVersion}: ` +
              `${result.days} ngày, ghi ${result.savedRows} dòng, xoá ${result.deletedRows} dòng, ` +
              (result.last
                ? `lô cuối, recompute-derived ${result.derivedJobId ?? "không xếp"}`
                : result.nextJobId ? `đã xếp lô kế ${result.nextJobId}` : "lô kế đã có sẵn"),
          );
        } catch (err) {
          console.error(
            `[recompute-history] job ${job.id} ${job.data.cursorDate}…${job.data.toDate} lỗi: ${err instanceof Error ? err.message : String(err)}`,
          );
          throw err;
        }
      }
    };
  },
);
