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

/** Phiên bản lấy từ `apps/api/package.json` (đường dẫn đúng cho cả `src/` lẫn bản build). */
export const API_VERSION: string = (
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }
).version;
