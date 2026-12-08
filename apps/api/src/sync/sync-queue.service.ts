import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { createBoss, sendSyncUser, type SyncUserJob } from "@kinetiq/worker";
import { readAuthEnv } from "../auth/auth-env.js";

type Boss = ReturnType<typeof createBoss>;

/** Job thủ công mà API gửi: luôn có `runId` của dòng `sync_runs` vừa tạo. */
export type ManualSyncJob = Omit<SyncUserJob, "trigger" | "slot" | "runId"> & { runId: string };

/**
 * Gửi job `sync-user` lên pg-boss (schema `pgboss`, role `kinetiq_app`). API chỉ gửi nên tắt
 * `schedule` và `supervise` (bảo trì, cron do worker lo). Boss khởi động ở lần gửi đầu tiên chứ không lúc
 * dựng app, để route khác vẫn chạy khi hàng đợi chưa sẵn sàng; khởi động lỗi thì lần sau thử lại.
 */
@Injectable()
export class SyncQueueService implements OnApplicationShutdown {
  private readonly logger = new Logger(SyncQueueService.name);
  private boss: Promise<Boss> | undefined;

  /** Gửi job ưu tiên thủ công (`MANUAL_SYNC_PRIORITY`); trả id job pg-boss. */
  async sendManual(job: ManualSyncJob): Promise<string> {
    const boss = await this.start();
    const id = await sendSyncUser(boss, { ...job, trigger: "manual" });
    if (!id) throw new Error("pg-boss không nhận job sync-user thủ công");
    return id;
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
