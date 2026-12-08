// Lệnh thử: "Kiểm tra kết nối" rồi kéo 1 ngày qua registry, in kết quả rút gọn (không in key).
//
//   pnpm --filter @kinetiq/sources check:garmin -- --date 2026-11-13
//   pnpm --filter @kinetiq/sources check:garmin -- --previously-active
//   pnpm --filter @kinetiq/sources check:garmin -- --skip-check          # kéo thẳng như worker
//   pnpm --filter @kinetiq/sources check:garmin -- --source demo --extra-adapter /đường/dẫn/demo.mjs
//
// Biến: GARMIN_PERSONAL_API_KEY (key thử), GARMIN_PERSONAL_API_BASE_URL (mặc định máy chủ giả lập
// http://127.0.0.1:4639). Máy chủ không phải localhost thì phải thêm `--real`.
// `--extra-adapter` nạp một module ESM có `export default` là một `HealthSource` rồi đăng ký vào
// registry (thay adapter cùng nguồn nếu có): chứng minh thêm nguồn hoặc đổi adapter dự phòng không
// phải sửa code gọi bên dưới.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { GARMIN_BASE_URL_ENV } from "../garmin/personal-api-adapter.js";
import { isSourceError, type HealthSource } from "../health-source.js";
import { createDefaultRegistry } from "../registry.js";

const FAKE_BASE_URL = "http://127.0.0.1:4639";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

const yesterdayInVietnam = (): string => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
  return new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
};

const isHealthSource = (v: unknown): v is HealthSource =>
  typeof v === "object" &&
  v !== null &&
  typeof (v as HealthSource).source === "string" &&
  typeof (v as HealthSource).checkConnection === "function" &&
  typeof (v as HealthSource).fetchWindow === "function";

async function main(): Promise<number> {
  const { values: args } = parseArgs({
    options: {
      source: { type: "string", default: "garmin" },
      date: { type: "string" },
      "previously-active": { type: "boolean", default: false },
      "extra-adapter": { type: "string", multiple: true, default: [] },
      "skip-check": { type: "boolean", default: false },
      real: { type: "boolean", default: false },
    },
    // `pnpm … check:garmin -- --date …` chuyển cả dấu `--` vào; bỏ qua nó.
    args: process.argv.slice(2).filter((a) => a !== "--"),
  });

  const baseUrl = process.env[GARMIN_BASE_URL_ENV]?.trim() || FAKE_BASE_URL;
  const host = new URL(baseUrl).hostname;
  if (!LOCAL_HOSTS.has(host) && !args.real) {
    console.error(`Base URL trỏ tới ${host}, không phải máy chủ cục bộ. Thêm --real nếu thật sự muốn gọi.`);
    return 2;
  }
  const apiKey = process.env.GARMIN_PERSONAL_API_KEY?.trim();
  if (!apiKey) {
    console.error("Thiếu GARMIN_PERSONAL_API_KEY (đặt trong môi trường hoặc packages/sources/.env).");
    return 2;
  }
  const date = args.date ?? yesterdayInVietnam();

  // ---- dựng registry: code gọi bên dưới không biết adapter cụ thể ----
  const registry = createDefaultRegistry({ ...process.env, [GARMIN_BASE_URL_ENV]: baseUrl });
  for (const modulePath of args["extra-adapter"]) {
    const mod = (await import(pathToFileURL(path.resolve(modulePath)).href)) as { default?: unknown };
    if (!isHealthSource(mod.default)) {
      console.error(`${modulePath} không export default một HealthSource.`);
      return 2;
    }
    registry.register(mod.default, { replace: true });
    console.log(`Đã đăng ký adapter thêm cho nguồn "${mod.default.source}".`);
  }

  // ---- code gọi: chỉ dùng HealthSource ----
  const credentials = { apiKey, previouslyActive: args["previously-active"] };
  const source = registry.get(args.source);
  console.log(`Nguồn: ${source.source} · máy chủ: ${new URL(baseUrl).host} · ngày: ${date}`);

  if (args["skip-check"]) {
    console.log("Kiểm tra kết nối: bỏ qua (--skip-check), kéo thẳng như worker");
  } else {
    const check = await source.checkConnection(credentials);
    if (!check.ok) {
      const wait = check.retryAfterSec === undefined ? "" : ` · retryAfterSec=${check.retryAfterSec}`;
      console.log(`Kiểm tra kết nối: LỖI ${check.errorCode}${wait}\n  ${check.message}`);
      return 1;
    }
    console.log("Kiểm tra kết nối: OK");
  }

  try {
    const started = Date.now();
    const payloads = await source.fetchWindow(credentials, { from: date, to: date });
    console.log(`Kéo dữ liệu: ${payloads.length} payload trong ${((Date.now() - started) / 1000).toFixed(1)} giây`);
    for (const p of payloads) {
      const bytes = Buffer.byteLength(JSON.stringify(p.payload));
      const items = Array.isArray(p.payload) ? ` · ${p.payload.length} phần tử` : "";
      console.log(`  • ${p.endpoint} [${p.windowStart} → ${p.windowEnd}] ${bytes} byte${items}`);
    }
    if (payloads.length === 0) {
      console.log("  Không có dữ liệu cho ngày này. Máy chủ giả lập chỉ có dữ liệu trong khoảng của bản spike (thử --date 2026-11-13).");
    }
    return 0;
  } catch (err) {
    if (isSourceError(err)) {
      const wait = err.retryAfterSec === undefined ? "" : ` · retryAfterSec=${err.retryAfterSec}`;
      console.log(`Kéo dữ liệu: LỖI ${err.code}${wait}\n  ${err.messageVi}`);
      return 1;
    }
    throw err;
  }
}

process.exitCode = await main();
