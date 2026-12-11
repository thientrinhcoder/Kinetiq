import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AdminModule } from "./admin/admin.module.js";
import { AuthGuard } from "./auth/auth.guard.js";
import { AuthModule } from "./auth/auth.module.js";
import { RolesGuard } from "./auth/roles.guard.js";
import { ApiExceptionFilter } from "./common/api-exception.filter.js";
import { DatabaseModule } from "./database/database.module.js";
import { HealthModule } from "./health/health.module.js";
import { MeModule } from "./me/me.module.js";
import { ScoresModule } from "./scores/scores.module.js";
import { SourcesModule } from "./sources/sources.module.js";
import { SyncModule } from "./sync/sync.module.js";

/** Giới hạn tần suất mặc định: 60 yêu cầu mỗi phút cho mỗi IP. */
export const RATE_LIMIT = { ttl: 60_000, limit: 60 } as const;

@Module({
  imports: [ThrottlerModule.forRoot([RATE_LIMIT]), AuthModule, DatabaseModule, HealthModule, MeModule, AdminModule, SyncModule, SourcesModule, ScoresModule],
  providers: [
    // Thứ tự chạy: giới hạn tần suất, xác thực phiên, rồi vai trò.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule {}
