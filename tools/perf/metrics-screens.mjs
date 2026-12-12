#!/usr/bin/env node
// Đo hiệu năng màn Chỉ số với 90 ngày: trình duyệt giả lập iPhone (Chromium qua Playwright, viewport 402×874,
// DPR 3, cảm ứng, Fast 4G 150 ms / 1,6 Mb/s xuống / 750 kb/s lên, CPU chậm 4×) và p95 các route `metrics`
// với đồng thời 10 request. Trình duyệt đo: LCP, thời điểm biểu đồ vẽ xong, thời gian đổi 7 → 90 ngày, khung
// hình dài nhất khi chạm và kéo. Không in cookie; kết quả ghi JSON ở `--out`.
// Dùng: node tools/perf/metrics-screens.mjs --base http://localhost:4952 --api http://localhost:4951 \
//   --cookie-file <tệp cookie> --activity-id <mã buổi tập> --playwright <đường dẫn module playwright> \
//   --out <tệp json> [--runs 3] [--requests 100] [--concurrency 10] [--screenshots <thư mục>]
// Tệp cookie: một dòng `kinetiq.session_token=<giá trị>` (cùng định dạng với `today-p95.mjs`).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { parseCookie, percentile } from "./today-p95.mjs";

const USAGE =
  "metrics-screens.mjs --base <url> --api <url> --cookie-file <tệp> --activity-id <mã> --playwright <module> --out <json> [--runs 3] [--requests 100] [--concurrency 10] [--screenshots <thư mục>]";

export const DATE = "2026-12-12";
export const SCREEN_PATHS = [
  "/",
  "/chi-so/giac-ngu",
  "/chi-so/strain",
  "/chi-so/hoi-phuc",
  "/chi-so/stress",
  "/chi-so/the-luc",
  "/chi-so/sinh-hoat",
];
export const SAMPLE_PATH = "/thu-bieu-do";
export const TREND_METRICS = ["hrv.night_avg", "hr.resting", "nap.total", "stress.self_avg"];
export const LOAD_BUDGET_MS = 2000;
export const FRAME_BUDGET_MS = 50;
const API_SCREENS = ["sleep", "strain", "recovery", "stress", "fitness", "body"];

const IPHONE = {
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  isMobile: true,
  hasTouch: true,
  locale: "vi-VN",
  timezoneId: "Asia/Ho_Chi_Minh",
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
};
// Fast 4G theo bộ mẫu của Chrome: băng thông tính bằng byte mỗi giây.
const FAST_4G = { latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8, connectionType: "cellular4g" };
const CPU_RATE = 4;

/** Đọc tham số dòng lệnh; ném lỗi tiếng Việt khi thiếu hoặc sai. */
export function parseMetricsArgs(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      base: { type: "string" },
      api: { type: "string" },
      "cookie-file": { type: "string" },
      "activity-id": { type: "string" },
      playwright: { type: "string" },
      out: { type: "string" },
      runs: { type: "string", default: "3" },
      requests: { type: "string", default: "100" },
      concurrency: { type: "string", default: "10" },
      screenshots: { type: "string" },
    },
    strict: true,
  });
  const required = ["base", "api", "cookie-file", "activity-id", "playwright", "out"];
  const missing = required.filter((k) => !values[k]);
  if (missing.length) throw new Error(`Thiếu tham số ${missing.map((k) => `--${k}`).join(", ")}. Cách dùng: ${USAGE}`);
  const positive = (name, raw) => {
    if (!/^\d+$/.test(raw) || Number(raw) < 1) throw new Error(`--${name} phải là số nguyên từ 1 trở lên, nhận "${raw}".`);
    return Number(raw);
  };
  for (const name of ["base", "api"]) {
    let url;
    try {
      url = new URL(values[name]);
    } catch {
      throw new Error(`--${name} không phải URL hợp lệ.`);
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`--${name} phải bắt đầu bằng http:// hoặc https://.`);
  }
  return {
    base: values.base.replace(/\/$/, ""),
    api: values.api.replace(/\/$/, ""),
    cookieFile: values["cookie-file"],
    activityId: values["activity-id"],
    playwright: values.playwright,
    out: values.out,
    runs: positive("runs", values.runs),
    requests: positive("requests", values.requests),
    concurrency: positive("concurrency", values.concurrency),
    screenshots: values.screenshots ?? null,
  };
}

/** Trung vị của mảng số; mảng rỗng trả `null`. */
export function median(values) {
  const nums = values.filter((v) => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
  if (nums.length === 0) return null;
  const mid = Math.floor(nums.length / 2);
  return nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
}

/** Route `metrics` và trend cần đo p95, kèm đường dẫn API tương ứng. */
export function apiRoutes(activityId) {
  const routes = [["today", `/api/today?date=${DATE}`]];
  for (const screen of API_SCREENS) routes.push([`metrics:${screen}`, `/api/metrics/${screen}?date=${DATE}`]);
  for (const metric of TREND_METRICS) routes.push([`trend:${metric}:90`, `/api/metrics/trend?metric=${encodeURIComponent(metric)}&range=90&end=${DATE}`]);
  routes.push(["activity", `/api/activities/${encodeURIComponent(activityId)}`]);
  return routes;
}

// Chạy trước mọi trang: LCP, tác vụ dài nhất (longtask).
const OBSERVERS = `
  window.__lcp = 0;
  window.__longtask = 0;
  try {
    new PerformanceObserver((list) => { const e = list.getEntries().at(-1); window.__lcp = e.startTime; })
      .observe({ type: "largest-contentful-paint", buffered: true });
  } catch {}
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__longtask = Math.max(window.__longtask, e.duration); })
      .observe({ type: "longtask", buffered: true });
  } catch {}
`;

/**
 * Trang sẵn sàng khi không còn `aria-busy`, mọi thẻ biểu đồ không ở `loading`, và có biểu đồ vẽ (SVG).
 * `loose` (trang mẫu `/thu-bieu-do`, có thẻ ở trạng thái `loading` cố định để trình bày) chỉ cần tài liệu
 * đã tải xong và có một SVG biểu đồ.
 */
function pageReady(loose) {
  if (document.readyState !== "complete") return false;
  if (loose) return document.querySelector("[data-chart] svg") !== null;
  if (document.querySelector('[aria-busy="true"]')) return false;
  const figures = [...document.querySelectorAll("[data-chart]")];
  if (figures.some((f) => f.getAttribute("data-state") === "loading")) return false;
  if (figures.length === 0) return document.querySelector("main") !== null;
  return figures.some((f) => f.querySelector("svg") !== null);
}

/** Bắt đầu đếm khoảng cách giữa các khung hình (rAF). */
function startFrameMonitor() {
  const m = (window.__mon = { gaps: [], last: null, on: true });
  const step = (t) => {
    if (!m.on) return;
    if (m.last !== null) m.gaps.push(t - m.last);
    m.last = t;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Dừng đếm khung hình; trả số khung và khoảng cách dài nhất (ms). */
function stopFrameMonitor() {
  const m = window.__mon;
  m.on = false;
  let max = 0;
  let over = 0;
  for (const g of m.gaps) {
    if (g > max) max = g;
    if (g > 50) over += 1;
  }
  return { frames: m.gaps.length, maxGapMs: max, framesOver50ms: over };
}

async function measureOnce(browser, cfg, cookieName, cookieValue, path, shotName) {
  const context = await browser.newContext({ ...IPHONE });
  await context.addCookies([{ name: cookieName, value: cookieValue, url: cfg.base }]);
  await context.addInitScript(OBSERVERS);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, ...FAST_4G });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_RATE });

  const loose = path === SAMPLE_PATH;
  const sep = path.includes("?") ? "&" : "?";
  const start = `${path}${sep}khoang=7`;
  await page.goto(`${cfg.base}${start}`, { waitUntil: "commit", timeout: 60_000 });
  await page.waitForFunction(pageReady, loose, { timeout: 60_000, polling: 50 });
  const readyMs = await page.evaluate(() => performance.now());
  await page.waitForTimeout(1200);
  const lcpMs = await page.evaluate(() => window.__lcp);
  const longtaskMs = await page.evaluate(() => window.__longtask);

  const radios = page.locator('[role="radiogroup"] [role="radio"]');
  const out = { readyMs, lcpMs, longtaskMs, rangeSwitchMs: null, rangeUrlOk: null, tapMaxGapMs: null, dragMaxGapMs: null };
  if ((await radios.count()) === 3) {
    const t0 = await page.evaluate(() => performance.now());
    await radios.nth(2).click();
    await page.waitForURL(/khoang=90/, { timeout: 60_000 });
    await page.waitForFunction(pageReady, loose, { timeout: 60_000, polling: 50 });
    out.rangeSwitchMs = (await page.evaluate(() => performance.now())) - t0;
    out.rangeUrlOk = /khoang=90/.test(page.url());
  }
  if (shotName && cfg.screenshots) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(cfg.screenshots, `${shotName}.png`) });
  }
  const chart = page.locator("figure[data-chart] svg").first();
  const box = (await chart.count()) > 0 ? await chart.boundingBox() : null;
  if (box) {
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.evaluate(startFrameMonitor);
    await page.touchscreen.tap(cx, cy);
    await page.waitForTimeout(800);
    out.tapMaxGapMs = (await page.evaluate(stopFrameMonitor)).maxGapMs;
    await page.evaluate(startFrameMonitor);
    await page.mouse.move(cx - 90, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 90, cy, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    out.dragMaxGapMs = (await page.evaluate(stopFrameMonitor)).maxGapMs;
  }
  await context.close();
  return out;
}

async function measurePage(browser, cfg, cookieName, cookieValue, path) {
  const runs = [];
  for (let i = 0; i < cfg.runs; i += 1) {
    console.error(`Đo ${path}, lần ${i + 1}/${cfg.runs}`);
    const shot = cfg.screenshots && i === 0 ? path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "today" : null;
    runs.push(await measureOnce(browser, cfg, cookieName, cookieValue, path, shot));
  }
  const pick = (key) => median(runs.map((r) => r[key]));
  const maxOf = (key) => {
    const vals = runs.map((r) => r[key]).filter((v) => typeof v === "number");
    return vals.length ? Math.max(...vals) : null;
  };
  return {
    path,
    runs: cfg.runs,
    readyMs: pick("readyMs"),
    lcpMs: pick("lcpMs"),
    longtaskMaxMs: maxOf("longtaskMs"),
    rangeSwitch7to90Ms: pick("rangeSwitchMs"),
    rangeUrlOk: runs.every((r) => r.rangeUrlOk !== false),
    tapMaxGapMs: maxOf("tapMaxGapMs"),
    dragMaxGapMs: maxOf("dragMaxGapMs"),
    loadWithinBudget: (pick("readyMs") ?? Infinity) < LOAD_BUDGET_MS,
  };
}

async function pool(total, concurrency, task) {
  let next = 0;
  const worker = async () => {
    while (next < total) {
      next += 1;
      await task();
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, total) }, worker));
}

/** p95 từng route với đồng thời `concurrency`; `warmup` request đầu bị bỏ. Không ghi cookie vào kết quả. */
export async function measureApi(api, cookieLine, routes, requests, concurrency, warmup = 10) {
  const out = {};
  for (const [name, path] of routes) {
    const call = async () => {
      const started = performance.now();
      let status = 0;
      try {
        const res = await fetch(`${api}${path}`, { headers: { cookie: cookieLine } });
        status = res.status;
        await res.arrayBuffer();
      } catch {
        status = 0;
      }
      return { ms: performance.now() - started, status };
    };
    await pool(warmup, concurrency, call);
    const samples = [];
    await pool(requests, concurrency, async () => samples.push(await call()));
    const times = samples.map((s) => s.ms).sort((a, b) => a - b);
    const bad = samples.filter((s) => s.status < 200 || s.status >= 300);
    const statuses = {};
    for (const s of bad) statuses[s.status] = (statuses[s.status] ?? 0) + 1;
    out[name] = {
      path: path.replace(/cookie=[^&]*/, ""),
      requests: samples.length,
      concurrency,
      p50Ms: percentile(times, 50),
      p95Ms: percentile(times, 95),
      maxMs: times[times.length - 1],
      non2xx: bad.length,
      statuses,
    };
  }
  return out;
}

async function main() {
  const cfg = parseMetricsArgs(process.argv.slice(2));
  const cookieLine = parseCookie(readFileSync(cfg.cookieFile, "utf8"));
  const eq = cookieLine.indexOf("=");
  const cookieName = cookieLine.slice(0, eq);
  const cookieValue = cookieLine.slice(eq + 1);
  const { chromium } = createRequire(import.meta.url)(cfg.playwright);
  if (cfg.screenshots) mkdirSync(cfg.screenshots, { recursive: true });

  const browser = await chromium.launch();
  const result = {
    generatedAt: new Date().toISOString(),
    environment: {
      browser: `Chromium ${browser.version()}`,
      engine: "WebKit không được cài trong môi trường này; đo bằng Chromium",
      device: "iPhone 402×874, DPR 3, cảm ứng",
      network: "Fast 4G: 150 ms, 1,6 Mb/s xuống, 750 kb/s lên",
      cpuRate: CPU_RATE,
      date: DATE,
      budgets: { loadMs: LOAD_BUDGET_MS, frameMs: FRAME_BUDGET_MS },
    },
    screens: [],
    api: {},
  };
  try {
    for (const path of [...SCREEN_PATHS, SAMPLE_PATH]) {
      const shotName = path === SAMPLE_PATH ? null : path;
      result.screens.push(await measurePage(browser, { ...cfg, screenshots: cfg.screenshots && shotName ? cfg.screenshots : null }, cookieName, cookieValue, path));
    }
    result.screens.push(
      await measurePage(browser, { ...cfg, screenshots: null }, cookieName, cookieValue, `/chi-so/hoat-dong/${encodeURIComponent(cfg.activityId)}`),
    );
  } finally {
    await browser.close();
  }
  result.api = await measureApi(cfg.api, cookieLine, apiRoutes(cfg.activityId), cfg.requests, cfg.concurrency);
  mkdirSync(cfg.out.replace(/\/[^/]*$/, ""), { recursive: true });
  writeFileSync(cfg.out, `${JSON.stringify(result, null, 2)}\n`);
  for (const s of result.screens) {
    console.log(`${s.path}: tải ${s.readyMs?.toFixed(0)} ms, LCP ${s.lcpMs?.toFixed(0)} ms, 7→90 ${s.rangeSwitch7to90Ms?.toFixed(0) ?? "—"} ms`);
  }
  for (const [name, r] of Object.entries(result.api)) {
    console.log(`${name}: p95 ${r.p95Ms.toFixed(1)} ms, không 2xx ${r.non2xx}`);
  }
  console.log(`Kết quả: ${cfg.out}`);
  return 0;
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
