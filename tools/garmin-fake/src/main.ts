// Khởi động máy chủ giả lập Garmin: `pnpm --filter @kinetiq/garmin-fake start`.
// Biến (đọc thêm từ tools/garmin-fake/.env nếu có):
//   GARMIN_FAKE_DATA_DIR      thư mục JSON spike, ví dụ <repo chính>/data/spike/owner (bắt buộc)
//   GARMIN_FAKE_VALID_KEYS    key hợp lệ, cách nhau bởi dấu phẩy (bắt buộc)
//   GARMIN_FAKE_PORT          mặc định 4639
//   GARMIN_FAKE_HOST          mặc định 127.0.0.1
//   GARMIN_FAKE_MODE          chế độ lỗi chung lúc khởi động, ví dụ `rate-limit=2,retry-after=120`
//   GARMIN_FAKE_TOKEN_TTL_SEC hạn token, mặc định 86400 (24 giờ như Garmin)
//   GARMIN_FAKE_CIRQA_KEYS    key (trong danh sách hợp lệ) của tài khoản chỉ có Cirqa, cách nhau bởi dấu phẩy
import path from "node:path";
import { GarminFakeServer } from "./server.ts";

const env = process.env;
const dataDir = env.GARMIN_FAKE_DATA_DIR?.trim();
const splitKeys = (raw: string | undefined): string[] => (raw ?? "").split(",").map((k) => k.trim()).filter(Boolean);
const validKeys = splitKeys(env.GARMIN_FAKE_VALID_KEYS);
const cirqaKeys = splitKeys(env.GARMIN_FAKE_CIRQA_KEYS);
const port = Number(env.GARMIN_FAKE_PORT ?? "4639");
const host = env.GARMIN_FAKE_HOST?.trim() || "127.0.0.1";
const tokenTtlSec = Number(env.GARMIN_FAKE_TOKEN_TTL_SEC ?? "86400");

if (!dataDir) {
  console.error("Thiếu GARMIN_FAKE_DATA_DIR (thư mục data/spike/<tài khoản> của repo chính).");
  process.exit(1);
}
if (!Number.isInteger(port) || port <= 0 || !(tokenTtlSec > 0)) {
  console.error("GARMIN_FAKE_PORT hoặc GARMIN_FAKE_TOKEN_TTL_SEC không hợp lệ.");
  process.exit(1);
}

let fake: GarminFakeServer;
try {
  fake = new GarminFakeServer({
    dataDir: path.resolve(dataDir),
    validKeys,
    tokenTtlSec,
    cirqaKeys,
    ...(env.GARMIN_FAKE_MODE ? { initialMode: env.GARMIN_FAKE_MODE } : {}),
  });
  await fake.listen(port, host);
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}

console.log(`Máy chủ giả lập Garmin chạy ở http://${host}:${port} · ${validKeys.length} key hợp lệ, ${cirqaKeys.length} key Cirqa`);
console.log(`Quản trị: POST /__fake/mode {"mode":"rate-limit=2","key":"<tuỳ chọn>"} · GET /__fake/requests`);

const shutdown = () => {
  void fake.close().then(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
