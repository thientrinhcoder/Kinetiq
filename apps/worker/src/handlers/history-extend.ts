import type { JobWithMetadata } from "pg-boss";
import { QUEUES, type HistoryExtendJob } from "../queues.js";
import { resolveHistoryAlgoVersion } from "../scores/history-algo-version.js";
import { runHistoryExtensionPart } from "../sync/history-extension.js";
import { defineHandler } from "./define-handler.js";

/** Số người được nạp thêm lịch sử cùng lúc trên một worker; mỗi người một key nên nhịp gọi từng key không đổi. */
export const HISTORY_EXTEND_CONCURRENCY = 2;

/**
 * Handler `history-extend`: chạy một phần nạp thêm lịch sử cũ rồi tính lại điểm, Căng thẳng và Năng lượng theo thứ tự
 * ngày từ ngày cũ nhất vừa nạp tới nay (nền 28 ngày và chuỗi tải của các ngày sau đều đổi theo). Lỗi nguồn không ném:
 * phần đó tự hẹn lại; chỉ lỗi hệ thống mới để pg-boss thử lại, và lần thử lại đi tiếp từ điểm dừng.
 */
export const historyExtendHandler = defineHandler<HistoryExtendJob>(
  QUEUES.historyExtend,
  { localConcurrency: HISTORY_EXTEND_CONCURRENCY, includeMetadata: true },
  ({ boss, database }) => {
    const algoVersion = resolveHistoryAlgoVersion();
    return async (jobs) => {
      for (const job of jobs as JobWithMetadata<HistoryExtendJob>[]) {
        const result = await runHistoryExtensionPart(database.db, boss, job.data, {
          jobId: job.id,
          retried: job.retryCount > 0,
          algoVersion,
        });
        if (result.status === "stale") {
          console.log(`[history-extend] job ${job.id}: lượt đã dừng hoặc đã thay, bỏ qua${result.recomputeJobId ? ", đã xếp tính lại phần đã nạp" : ""}`);
          continue;
        }
        const { state } = result;
        console.log(
          `[history-extend] ${job.data.userId}: ${result.status}, ${result.chunks} khúc, đã nạp ${state.daysLoaded}/${state.daysTotal} ngày` +
            (state.nextRunAt ? `, phần kế ${state.nextRunAt.toISOString()}` : ""),
        );
        if (result.recomputeJobId) console.log(`[history-extend] ${job.data.userId}: tính lại từ ${result.recomputeFrom}`);
      }
    };
  },
);
