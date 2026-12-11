import { readFileSync } from "node:fs";

export const DEFAULT_API_PORT = 3001;
export const GLOBAL_PREFIX = "api";

/** Đọc cổng từ `KINETIQ_API_PORT`; trống thì dùng 3001, sai thì ném lỗi để dừng khởi động. */
export function readPort(env: NodeJS.ProcessEnv = process.env): number {
  const raw = env.KINETIQ_API_PORT?.trim();
  if (!raw) return DEFAULT_API_PORT;
  const port = Number(raw);
  if (!/^\d+$/.test(raw) || port < 1 || port > 65535) {
    throw new Error(`KINETIQ_API_PORT không hợp lệ: "${raw}" (cần số nguyên 1–65535)`);
  }
  return port;
}

/**
 * Giá trị `trust proxy` của Express lấy từ `KINETIQ_TRUST_PROXY`; trống thì không tin proxy nào.
 *
 * Sau reverse proxy (Caddy ở môi trường beta), `req.ip` là địa chỉ của proxy, nên giới hạn 60 yêu cầu
 * mỗi phút cho mỗi IP sẽ dồn mọi người dùng vào một hạn mức. Đặt `uniquelocal` để Express đọc IP khách
 * từ X-Forwarded-For khi yêu cầu tới từ dải mạng riêng (mạng Docker), và chỉ khi đó.
 */
export function readTrustProxy(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const raw = env.KINETIQ_TRUST_PROXY?.trim();
  return raw ? raw : undefined;
}

/** Phiên bản lấy từ `apps/api/package.json` (đường dẫn đúng cho cả `src/` lẫn bản build). */
export const API_VERSION: string = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }
).version;
