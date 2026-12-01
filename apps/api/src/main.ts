import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { GLOBAL_PREFIX, readPort } from "./config.js";

const port = readPort();
const app = await NestFactory.create(AppModule);
app.setGlobalPrefix(GLOBAL_PREFIX);
app.enableShutdownHooks();
await app.listen(port);
