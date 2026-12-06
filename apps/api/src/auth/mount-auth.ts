import type { NestExpressApplication } from "@nestjs/platform-express";
import { toNodeHandler } from "better-auth/node";
import { AUTH_BASE_PATH, SIGN_IN_EMAIL_PATH, type Auth } from "./auth.js";
import { AUTH } from "./auth.module.js";
import { normalizeSignInErrorBody } from "./sign-in-errors.js";

const SIGN_IN_EMAIL_URL_PATH = `${AUTH_BASE_PATH}${SIGN_IN_EMAIL_PATH}`;

/**
 * Bọc handler Better Auth: lỗi của `/sign-in/email` xảy ra trước hook (JSON hỏng, sai origin, thiếu
 * trường) được viết lại theo `AuthApiErrorSchema`; mọi phản hồi khác giữ nguyên.
 */
export function createAuthRequestHandler(auth: Pick<Auth, "handler">) {
  return async (request: Request): Promise<Response> => {
    const response = await auth.handler(request);
    if (response.ok || new URL(request.url).pathname !== SIGN_IN_EMAIL_URL_PATH) return response;
    const body: unknown = await response
      .clone()
      .json()
      .catch(() => undefined);
    const normalized = normalizeSignInErrorBody(response.status, body);
    if (!normalized) return response;
    const headers = new Headers(response.headers);
    headers.delete("content-length");
    headers.set("content-type", "application/json");
    return new Response(JSON.stringify(normalized.body), { status: normalized.status, headers });
  };
}

/**
 * Gắn handler Better Auth vào Express ở `/api/auth/*` trước body parser và router của Nest:
 * Better Auth tự đọc body thô. App phải tạo với `bodyParser: false`; hàm này bật lại body parser
 * JSON và urlencoded cho mọi tuyến còn lại.
 */
export function mountAuth(app: NestExpressApplication): void {
  const auth = app.get<Auth>(AUTH);
  app.getHttpAdapter().getInstance().all(`${AUTH_BASE_PATH}/*splat`, toNodeHandler(createAuthRequestHandler(auth)));
  app.useBodyParser("json");
  app.useBodyParser("urlencoded", { extended: true });
}
