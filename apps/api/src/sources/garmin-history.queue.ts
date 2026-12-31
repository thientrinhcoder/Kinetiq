// Xếp phần nạp thêm lịch sử cũ vào hàng đợi `history-extend` trong chính transaction đổi tiến độ, bằng PgBoss chỉ gửi.
import { transactionExecutor, sendHistoryExtend, type HistoryExtendJob } from "@kinetiq/worker";
import type { UserTransaction } from "@kinetiq/db";
import type { PgBossHistoryBackfillQueue } from "./history-backfill.queue.js";

export interface HistoryExtendQueue {
  /** Job chỉ tồn tại khi `tx` commit; ném lỗi thì cả thay đổi tiến độ bị huỷ. */
  enqueue(tx: UserTransaction, job: HistoryExtendJob, cursor: string): Promise<void>;
}

export class PgBossHistoryExtendQueue implements HistoryExtendQueue {
  constructor(private readonly sender: PgBossHistoryBackfillQueue) {}

  async enqueue(tx: UserTransaction, job: HistoryExtendJob, cursor: string): Promise<void> {
    await sendHistoryExtend(await this.sender.boss(), job, { cursor, db: transactionExecutor(tx) });
  }
}
