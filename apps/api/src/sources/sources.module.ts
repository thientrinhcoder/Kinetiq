import { Logger, Module } from "@nestjs/common";
import { createDefaultRegistry, type HealthSourceRegistry } from "@kinetiq/sources";
import { UserContextService } from "../database/user-context.service.js";
import { readAuthEnv } from "../auth/auth-env.js";
import { loadEncryptionKeyForApi } from "./encryption-key.js";
import { PgBossHistoryExtendQueue } from "./garmin-history.queue.js";
import { GarminHistoryService } from "./garmin-history.service.js";
import { PgBossHistoryBackfillQueue, type HistoryBackfillQueue } from "./history-backfill.queue.js";
import { SourceConnectionService } from "./source-connection.service.js";
import { SourcesController } from "./sources.controller.js";

/** Khoá ứng dụng mã hoá key nguồn (32 byte). */
export const ENCRYPTION_KEY = Symbol("ENCRYPTION_KEY");
/** Registry nguồn dữ liệu, một instance cho cả tiến trình API. */
export const SOURCE_REGISTRY = Symbol("SOURCE_REGISTRY");
/** Hàng đợi `history-backfill` (pg-boss, chỉ gửi). */
export const HISTORY_BACKFILL_QUEUE = Symbol("HISTORY_BACKFILL_QUEUE");

const logger = new Logger("SourcesModule");

@Module({
  controllers: [SourcesController],
  providers: [
    { provide: ENCRYPTION_KEY, useFactory: () => loadEncryptionKeyForApi() },
    { provide: SOURCE_REGISTRY, useFactory: () => createDefaultRegistry(process.env) },
    {
      provide: HISTORY_BACKFILL_QUEUE,
      useFactory: () => new PgBossHistoryBackfillQueue(readAuthEnv().databaseUrl),
    },
    {
      provide: SourceConnectionService,
      inject: [UserContextService, SOURCE_REGISTRY, ENCRYPTION_KEY, HISTORY_BACKFILL_QUEUE],
      useFactory: (
        userContext: UserContextService,
        registry: HealthSourceRegistry,
        encryptionKey: Buffer,
        historyBackfill: HistoryBackfillQueue,
      ) =>
        new SourceConnectionService({
          runAsUser: (user, fn) => userContext.run({ user }, fn),
          registry,
          encryptionKey,
          historyBackfill,
          reportError: (message, error) =>
            logger.error(`${message}: ${error instanceof Error ? error.message : String(error)}`),
        }),
    },
    {
      provide: GarminHistoryService,
      inject: [UserContextService, HISTORY_BACKFILL_QUEUE],
      useFactory: (userContext: UserContextService, sender: PgBossHistoryBackfillQueue) =>
        new GarminHistoryService({
          runAsUser: (user, fn) => userContext.run({ user }, fn),
          queue: new PgBossHistoryExtendQueue(sender),
        }),
    },
  ],
})
export class SourcesModule {}
