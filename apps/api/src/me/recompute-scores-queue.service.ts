import { randomUUID } from "node:crypto";
import { HttpStatus, Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { DEFAULT_TIMEZONE } from "@kinetiq/contracts";
import type { UserTransaction } from "@kinetiq/db";
import { createBoss, sendRecomputeScores, transactionExecutor, type RecomputeScoresJob } from "@kinetiq/worker";
import { readAuthEnv } from "../auth/auth-env.js";
import { ApiException } from "../common/api-exception.js";

/** Số ngày gần nhất tính lại khi đầu vào điểm của người dùng đổi (cùng cửa sổ nền 28 ngày của công thức điểm). */
export const RECENT_RECOMPUTE_DAYS = 28;

const DAY_MS = 86_400_000;

/** Ngày dài nhất một lần tính lại được kéo về quá khứ (lần khám cũ hơn thì chỉ tính lại từ mốc này). */
export const MAX_RECOMPUTE_DAYS = 365;

/**
 * Số ngày cần tính lại khi đầu vào đổi từ ngày `from`: từ `from` tới hôm nay, ít nhất 28 ngày, nhiều nhất
 * `MAX_RECOMPUTE_DAYS`.
 */
export function recomputeDayCount(from: string, now: Date = new Date()): number {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE }).format(now);
  const span = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
  return Math.min(MAX_RECOMPUTE_DAYS, Math.max(RECENT_RECOMPUTE_DAYS, span));
}

/** `count` ngày liền nhau kết thúc ở ngày hiện tại theo giờ Việt Nam (gồm cả hai đầu), tăng dần. */
export function recentVietnamDays(count: number = RECENT_RECOMPUTE_DAYS, now: Date = new Date()): string[] {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE }).format(now);
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(end - (count - 1 - i) * DAY_MS).toISOString().slice(0, 10));
}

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
  async send(job: RecomputeScoresJob, runId: string, tx?: UserTransaction): Promise<string | null> {
    return sendRecomputeScores(await this.start(), job, { runId, ...(tx ? { db: transactionExecutor(tx) } : {}) });
  }

  /**
   * Xếp job tính lại `days` ngày gần nhất (mặc định 28). Job được ghi vào hàng đợi bằng chính giao dịch `tx`
   * của lần ghi: worker chỉ thấy job khi lần ghi đã commit, và lỗi ở đây làm rollback lần ghi. Lỗi thì ghi log
   * và ném 503 `SERVICE_UNAVAILABLE` với `unavailableMessage`.
   */
  async sendRecent(
    userId: string,
    runPrefix: string,
    unavailableMessage: string,
    tx: UserTransaction,
    days: number = RECENT_RECOMPUTE_DAYS,
  ): Promise<void> {
    try {
      await this.send({ userId, dates: recentVietnamDays(days) }, `${runPrefix}-${randomUUID()}`, tx);
    } catch (error) {
      this.logger.error(`Không xếp được job tính lại điểm (${runPrefix}): ${error instanceof Error ? error.message : String(error)}`);
      throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "SERVICE_UNAVAILABLE", unavailableMessage);
    }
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
