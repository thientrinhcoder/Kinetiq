import { Global, Module } from "@nestjs/common";
import { UserContextService } from "./user-context.service.js";

/** Toàn cục: mọi module tiêm được `UserContextService` để truy cập bảng dữ liệu cá nhân. */
@Global()
@Module({ providers: [UserContextService], exports: [UserContextService] })
export class DatabaseModule {}
