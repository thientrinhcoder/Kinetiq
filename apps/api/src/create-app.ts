import "reflect-metadata";
import type { LogLevel } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { mountAuth } from "./auth/mount-auth.js";
import { GLOBAL_PREFIX, readTrustProxy } from "./config.js";

/** Dựng app Nest đúng cấu hình chạy thật (Better Auth, body parser, tiền tố `/api`); chưa listen. */
export async function createApiApp(options: { logger?: LogLevel[] | false } = {}): Promise<NestExpressApplication> {
  // Body parser tắt ở đây và bật lại trong mountAuth, sau handler Better Auth.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    ...(options.logger !== undefined ? { logger: options.logger } : {}),
  });
  const trustProxy = readTrustProxy();
  if (trustProxy) app.set("trust proxy", trustProxy);
  mountAuth(app);
  app.setGlobalPrefix(GLOBAL_PREFIX);
  app.enableShutdownHooks();
  return app;
}
