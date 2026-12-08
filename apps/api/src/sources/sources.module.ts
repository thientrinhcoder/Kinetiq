import { Module } from "@nestjs/common";
import { createDefaultRegistry, type HealthSourceRegistry } from "@kinetiq/sources";
import { UserContextService } from "../database/user-context.service.js";
import { loadEncryptionKeyForApi } from "./encryption-key.js";
import { SourceConnectionService } from "./source-connection.service.js";
import { SourcesController } from "./sources.controller.js";

/** Khoá ứng dụng mã hoá key nguồn (32 byte). */
export const ENCRYPTION_KEY = Symbol("ENCRYPTION_KEY");
/** Registry nguồn dữ liệu, một instance cho cả tiến trình API. */
export const SOURCE_REGISTRY = Symbol("SOURCE_REGISTRY");

@Module({
  controllers: [SourcesController],
  providers: [
    { provide: ENCRYPTION_KEY, useFactory: () => loadEncryptionKeyForApi() },
    { provide: SOURCE_REGISTRY, useFactory: () => createDefaultRegistry(process.env) },
    {
      provide: SourceConnectionService,
      inject: [UserContextService, SOURCE_REGISTRY, ENCRYPTION_KEY],
      useFactory: (userContext: UserContextService, registry: HealthSourceRegistry, encryptionKey: Buffer) =>
        new SourceConnectionService({
          runAsUser: (user, fn) => userContext.run({ user }, fn),
          registry,
          encryptionKey,
        }),
    },
  ],
})
export class SourcesModule {}
