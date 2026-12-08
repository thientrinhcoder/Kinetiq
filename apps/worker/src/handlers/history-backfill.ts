import { QUEUES, type HistoryBackfillJob } from "../queues.js";
import { runHistoryBackfill } from "../sync/history-backfill.js";
import { defineHandler } from "./define-handler.js";

/**
 * Handler `history-backfill`: nạp (hoặc tiếp tục nạp) 28 ngày lịch sử của một người. Khúc lỗi thì
 * ném lời tiếng Việt để pg-boss thử lại theo `QUEUE_OPTIONS` (lùi luỹ thừa); lần thử lại bắt đầu từ
 * điểm dừng. Worker bị giết giữa chừng: heartbeat dừng, pg-boss thử lại job và cũng tiếp từ điểm dừng.
 */
export const historyBackfillHandler = defineHandler<HistoryBackfillJob>(
  QUEUES.historyBackfill,
  {},
  ({ boss, database }) =>
    async (jobs) => {
      for (const job of jobs) {
        const result = await runHistoryBackfill(database.db, boss, job.data);
        const progress = `${result.state.daysLoaded}/${result.state.daysTotal} ngày`;
        if (result.status === "failed") {
          const detail = result.cause instanceof Error ? ` (${result.cause.name})` : "";
          console.error(
            `[history-backfill] ${job.data.userId}: khúc ${result.failedChunk.from}…${result.failedChunk.to} lỗi${detail}, đã nạp ${progress}`,
          );
          throw new Error(`Nạp lịch sử dừng ở ${progress}: ${result.errorMessage}`);
        }
        console.log(`[history-backfill] ${job.data.userId}: xong ${progress}, lần này ${result.chunks.length} khúc`);
      }
    },
);
