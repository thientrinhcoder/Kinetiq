import { QUEUES, type HistoryBackfillJob } from "../queues.js";
import { runHistoryBackfill } from "../sync/history-backfill.js";
import { defineHandler } from "./define-handler.js";

/**
 * Handler `history-backfill`: nạp (hoặc tiếp tục nạp) 28 ngày lịch sử của một người. Khúc lỗi thì
 * ném lời tiếng Việt để pg-boss thử lại theo `QUEUE_OPTIONS` (lùi luỹ thừa); lần thử lại bắt đầu từ
 * điểm dừng. Worker bị giết giữa chừng: heartbeat dừng, pg-boss thử lại job và cũng tiếp từ điểm dừng.
 */
/**
 * Số người được nạp lịch sử cùng lúc trên một worker. Mỗi người có key Garmin riêng và mỗi người chỉ có
 * một job (id cố định), nên các job chạy song song không bao giờ dùng chung một key: nhịp gọi trên từng
 * key giữ như khi chạy lần lượt. Giới hạn ở 3 để tổng lời gọi từ một máy chủ vẫn nhỏ (đo 14/11/2026:
 * 186 lời gọi liền một key không gặp 429). Nếu Garmin vẫn trả 429, khúc đó lỗi, pg-boss thử lại sau ít
 * nhất 60 giây và chạy tiếp từ điểm dừng, không mất hay trùng dữ liệu.
 */
export const HISTORY_BACKFILL_CONCURRENCY = 3;

export const historyBackfillHandler = defineHandler<HistoryBackfillJob>(
  QUEUES.historyBackfill,
  { localConcurrency: HISTORY_BACKFILL_CONCURRENCY },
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
