import type { NestExpressApplication } from "@nestjs/platform-express";
import { toNodeHandler } from "better-auth/node";
import { AUTH_BASE_PATH, type Auth } from "./auth.js";
import { AUTH } from "./auth.module.js";

/**
 * Gắn handler Better Auth vào Express ở `/api/auth/*` trước body parser và router của Nest:
 * Better Auth tự đọc body thô. App phải tạo với `bodyParser: false`; hàm này bật lại body parser
 * JSON và urlencoded cho mọi tuyến còn lại.
 */
export function mountAuth(app: NestExpressApplication): void {
  const auth = app.get<Auth>(AUTH);
  app.getHttpAdapter().getInstance().all(`${AUTH_BASE_PATH}/*splat`, toNodeHandler(auth));
  app.useBodyParser("json");
  app.useBodyParser("urlencoded", { extended: true });
}
