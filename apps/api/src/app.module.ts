import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { HealthModule } from "./health/health.module.js";
import { SyncModule } from "./sync/sync.module.js";

/** Giới hạn tần suất mặc định: 60 yêu cầu mỗi phút cho mỗi IP. */
export const RATE_LIMIT = { ttl: 60_000, limit: 60 } as const;

@Module({
  imports: [ThrottlerModule.forRoot([RATE_LIMIT]), HealthModule, SyncModule],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
