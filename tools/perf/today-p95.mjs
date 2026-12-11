#!/usr/bin/env node
// Đo độ trễ `GET /api/today`: gọi song song bằng `fetch` của Node, bỏ các request khởi động rồi đo
// `--requests` request với `--concurrency` luồng, in p50, p95, p99, max và số phản hồi không phải 2xx.
// Cookie đọc từ tệp (chỉ phần `name=value`, không in ra). Không thêm thư viện.
// Dùng: node tools/perf/today-p95.mjs --url http://localhost:4822/api/today?date=2026-12-11 \
//         --cookie-file /đường/dẫn/cookie.txt [--requests 500] [--concurrency 10] [--warmup 50]
// Tệp cookie: một dòng `kinetiq.session_token=<giá trị>` hoặc dòng header `Cookie: ...`. Chạy API với
// KINETIQ_RATE_LIMIT_PER_MIN đủ lớn, nếu không ThrottlerGuard (60/phút) trả 429 và được tính vào non-2xx.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

const USAGE =
  "today-p95.mjs --url <url> --cookie-file <tệp> [--requests 500] [--concurrency 10] [--warmup 50]";

/** Đọc tham số dòng lệnh; ném lỗi tiếng Việt khi thiếu hoặc sai. */
export function parsePerfArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      url: { type: "string" },
      "cookie-file": { type: "string" },
      requests: { type: "string", default: "500" },
      concurrency: { type: "string", default: "10" },
      warmup: { type: "string", default: "50" },
    },
    strict: true,
  });
  if (!values.url || !values["cookie-file"]) throw new Error(`Thiếu tham số. Cách dùng: ${USAGE}`);
  const positive = (name, raw, min) => {
    if (!/^\d+$/.test(raw) || Number(raw) < min) throw new Error(`--${name} phải là số nguyên từ ${min} trở lên, nhận "${raw}".`);
    return Number(raw);
  };
  let url;
  try {
    url = new URL(values.url);
  } catch {
    throw new Error("--url không phải URL hợp lệ.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("--url phải bắt đầu bằng http:// hoặc https://.");
  return {
    url: url.toString(),
    cookieFile: values["cookie-file"],
    requests: positive("requests", values.requests, 1),
    concurrency: positive("concurrency", values.concurrency, 1),
    warmup: positive("warmup", values.warmup, 0),
  };
}

/** Giá trị header Cookie từ nội dung tệp; bỏ tiền tố `Cookie:` nếu có. */
export function parseCookie(text) {
  const line = text.split(/\r?\n/).map((l) => l.trim()).find((l) => l.length > 0);
  if (!line) throw new Error("Tệp cookie rỗng.");
  return line.replace(/^cookie:\s*/i, "");
}

/** Phân vị theo cách xếp hạng gần nhất (nearest-rank) trên mảng đã sắp tăng dần. */
export function percentile(sorted, p) {
  if (sorted.length === 0) throw new RangeError("Không có mẫu nào để tính phân vị.");
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

async function runPool(total, concurrency, task) {
  let next = 0;
  const worker = async () => {
    while (next < total) {
      next += 1;
      await task();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, worker));
}

async function main() {
  const args = parsePerfArgs(process.argv.slice(2).filter((a, i, all) => !(a === "--" && i === all.indexOf("--"))));
  const cookie = parseCookie(readFileSync(args.cookieFile, "utf8"));
  const call = async () => {
    const started = performance.now();
    try {
      const res = await fetch(args.url, { headers: { cookie } });
      await res.arrayBuffer();
      return { ms: performance.now() - started, ok: res.status >= 200 && res.status < 300, status: res.status };
    } catch {
      return { ms: performance.now() - started, ok: false, status: 0 };
    }
  };

  await runPool(args.warmup, args.concurrency, call);
  const samples = [];
  const wallStart = performance.now();
  await runPool(args.requests, args.concurrency, async () => samples.push(await call()));
  const wallMs = performance.now() - wallStart;

  const times = samples.map((s) => s.ms).sort((a, b) => a - b);
  const failed = samples.filter((s) => !s.ok);
  const statuses = {};
  for (const s of failed) statuses[s.status] = (statuses[s.status] ?? 0) + 1;
  const fmt = (v) => `${v.toFixed(1)} ms`;
  console.log(`URL: ${new URL(args.url).pathname}${new URL(args.url).search}`);
  console.log(`Khởi động: ${args.warmup} request; đo: ${samples.length} request, ${args.concurrency} luồng song song`);
  console.log(`Thời gian đo: ${(wallMs / 1000).toFixed(2)} s (${(samples.length / (wallMs / 1000)).toFixed(1)} request/s)`);
  console.log(`p50: ${fmt(percentile(times, 50))}`);
  console.log(`p95: ${fmt(percentile(times, 95))}`);
  console.log(`p99: ${fmt(percentile(times, 99))}`);
  console.log(`max: ${fmt(times[times.length - 1])}`);
  console.log(`Không phải 2xx: ${failed.length}${failed.length ? ` (${JSON.stringify(statuses)})` : ""}`);
  return failed.length === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then(
    (code) => process.exit(code),
    (err) => {
      console.error(err instanceof Error ? err.message : String(err));
      process.exit(1);
    },
  );
}
