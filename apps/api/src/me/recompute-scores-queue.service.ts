import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { createBoss, sendRecomputeScores, type RecomputeScoresJob } from "@kinetiq/worker";
import { readAuthEnv } from "../auth/auth-env.js";

type Boss = ReturnType<typeof createBoss>;

/**
 * Gửi job `recompute-scores` lên pg-boss (schema `pgboss`, role `kinetiq_app`). Cùng cách khởi động
 * lười và cấu hình chỉ-gửi như `SyncQueueService`: boss chạy ở lần gửi đầu tiên, khởi động lỗi thì lần
 * sau thử lại.
 */
@Injectable()
export class RecomputeScoresQueueService implements OnApplicationShutdown {
  private readonly logger = new Logger(RecomputeScoresQueueService.name);
  private boss: Promise<Boss> | undefined;

  /** `runId` làm khoá chống trùng của job (`<user>:<runId>`); trả id job, hoặc `null` khi khoá đã có. */
  async send(job: RecomputeScoresJob, runId: string): Promise<string | null> {
    return sendRecomputeScores(await this.start(), job, { runId });
  }

  private start(): Promise<Boss> {
    this.boss ??= (async () => {
      const boss = createBoss(readAuthEnv().databaseUrl, {
        schedule: false,
        supervise: false,
        application_name: "kinetiq-api",
      });
      boss.on("error", (error) => this.logger.error(`pg-boss lỗi: ${error.message}`));
      await boss.start();
      return boss;
    })().catch((error: unknown) => {
      this.boss = undefined;
      throw error;
    });
    return this.boss;
  }

  async onApplicationShutdown(): Promise<void> {
    const boss = await this.boss?.catch(() => undefined);
    this.boss = undefined;
    await boss?.stop({ graceful: false });
  }
}
