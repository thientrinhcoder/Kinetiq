// Gửi job nạp lịch sử lần đầu vào hàng đợi pg-boss `history-backfill` (worker xử lý). API chỉ gửi:
// PgBoss tạo lúc gửi lần đầu với `schedule: false`, `supervise: false`, bằng role `kinetiq_app` của
// `KINETIQ_DATABASE_URL`; đóng khi module dừng.
import { Logger, type OnModuleDestroy } from "@nestjs/common";
import { createBoss, enqueueHistoryBackfill, type EnqueueHistoryBackfillOutcome, type HistoryBackfillJob } from "@kinetiq/worker";

type PgBoss = ReturnType<typeof createBoss>;

/** Thứ `SourceConnectionService` cần để xếp nạp lịch sử; lệnh dev không có hàng đợi thì bỏ trống. */
export interface HistoryBackfillQueue {
  enqueue(job: HistoryBackfillJob): Promise<EnqueueHistoryBackfillOutcome>;
}

export class PgBossHistoryBackfillQueue implements HistoryBackfillQueue, OnModuleDestroy {
  private readonly logger = new Logger("HistoryBackfillQueue");
  private sender: Promise<PgBoss> | undefined;

  constructor(private readonly connectionString: string) {}

  /** PgBoss chỉ gửi, tạo ở lần gọi đầu và dùng chung cho mọi hàng đợi của module. */
  boss(): Promise<PgBoss> {
    this.sender ??= (async () => {
      const boss = createBoss(this.connectionString, { schedule: false, supervise: false, application_name: "kinetiq-api" });
      boss.on("error", (error: Error) => this.logger.error(`pg-boss lỗi: ${error.message}`));
      await boss.start();
      return boss;
    })().catch((error: unknown) => {
      this.sender = undefined;
      throw error;
    });
    return this.sender;
  }

  async enqueue(job: HistoryBackfillJob): Promise<EnqueueHistoryBackfillOutcome> {
    return enqueueHistoryBackfill(await this.boss(), job);
  }

  async onModuleDestroy(): Promise<void> {
    const pending = this.sender;
    this.sender = undefined;
    if (!pending) return;
    const boss = await pending.catch(() => undefined);
    await boss?.stop({ graceful: false });
  }
}
