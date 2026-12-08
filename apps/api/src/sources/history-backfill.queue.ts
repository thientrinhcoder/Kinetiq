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
  private boss: Promise<PgBoss> | undefined;

  constructor(private readonly connectionString: string) {}

  private started(): Promise<PgBoss> {
    this.boss ??= (async () => {
      const boss = createBoss(this.connectionString, { schedule: false, supervise: false, application_name: "kinetiq-api" });
      boss.on("error", (error: Error) => this.logger.error(`pg-boss lỗi: ${error.message}`));
      await boss.start();
      return boss;
    })().catch((error: unknown) => {
      this.boss = undefined;
      throw error;
    });
    return this.boss;
  }

  async enqueue(job: HistoryBackfillJob): Promise<EnqueueHistoryBackfillOutcome> {
    return enqueueHistoryBackfill(await this.started(), job);
  }

  async onModuleDestroy(): Promise<void> {
    const pending = this.boss;
    this.boss = undefined;
    if (!pending) return;
    const boss = await pending.catch(() => undefined);
    await boss?.stop({ graceful: false });
  }
}
