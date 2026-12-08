import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module.js";
import { mountAuth } from "./auth/mount-auth.js";
import { GLOBAL_PREFIX, readPort } from "./config.js";

const port = readPort();
// Body parser tắt ở đây và bật lại trong mountAuth, sau handler Better Auth.
const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
mountAuth(app);
app.setGlobalPrefix(GLOBAL_PREFIX);
app.enableShutdownHooks();
await app.listen(port);
