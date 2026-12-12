// Đo LCP màn Hôm nay: Chromium headless shell + CDP qua playwright-core (cài ngoài repo).
// Dùng: node lcp-measure.mjs --base http://localhost:4834 --cookie-jar <jar curl> --out lcp.json [--runs 5] [--path /]
// Cookie chỉ đọc từ tệp, không in. `--mock-auth` đặt phiên giả cho chế độ mock (chỉ để thử script).
import { chromium } from "playwright-core";
import { readFileSync, writeFileSync } from "node:fs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
};
const base = arg("base", "http://localhost:4834");
const runs = Number(arg("runs", "5"));
const path = arg("path", "/");
const out = arg("out");
const jar = arg("cookie-jar");
const mockAuth = process.argv.includes("--mock-auth");
const THRESHOLD_MS = 2000;
const executablePath =
  process.env.CHROMIUM_PATH ??
  `${process.env.HOME}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;

function cookiesFromJar(file) {
  const host = new URL(base).hostname;
  return readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.replace(/^#HttpOnly_/, ""))
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t"))
    .filter((f) => f.length >= 7)
    .map((f) => ({ name: f[5], value: f[6], domain: host, path: "/", httpOnly: true, secure: false, sameSite: "Lax" }));
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const browser = await chromium.launch({ executablePath });
const results = [];
for (let i = 0; i < runs; i += 1) {
  // Ngữ cảnh mới mỗi lần: bộ nhớ đệm trống (cold cache).
  const context = await browser.newContext({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    timezoneId: "Asia/Saigon",
    locale: "vi-VN",
  });
  if (jar) await context.addCookies(cookiesFromJar(jar));
  if (mockAuth) {
    await context.addInitScript(() =>
      localStorage.setItem("kinetiq.mockAuth", JSON.stringify({ sessionEmail: "admin@kinetiq.local", attempts: {} })),
    );
  }
  await context.addInitScript(() => {
    window.__lcp = null;
    new PerformanceObserver((list) => {
      const entry = list.getEntries().at(-1);
      if (entry) window.__lcp = { ms: entry.startTime, tag: entry.element?.tagName ?? null, size: entry.size };
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  // Fast 4G: 1,6 Mb/s xuống, 750 kb/s lên, trễ 150 ms (byte/giây cho CDP).
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1000 * 1000) / 8,
    uploadThroughput: (750 * 1000) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.goto(`${base}${path}`, { waitUntil: "load", timeout: 60000 });
  await page.waitForSelector('[data-slot="recommendation"]', { timeout: 30000 });
  await page.waitForTimeout(2500);
  const finalPath = new URL(page.url()).pathname;
  const lcp = await page.evaluate(() => window.__lcp);
  if (!lcp) throw new Error(`Lần ${i + 1}: không có mốc LCP`);
  if (finalPath !== path) throw new Error(`Lần ${i + 1}: bị chuyển tới ${finalPath} (chưa đăng nhập?)`);
  results.push({ run: i + 1, lcpMs: Math.round(lcp.ms), element: lcp.tag });
  await context.close();
}
await browser.close();

const values = results.map((r) => r.lcpMs);
const summary = {
  url: `${base}${path}`,
  viewport: "402x874 @3x, mobile",
  network: { name: "Fast 4G", downloadKbps: 1600, uploadKbps: 750, latencyMs: 150 },
  cpuThrottling: 4,
  cache: "cold (ngữ cảnh mới, cache tắt)",
  runs: results,
  medianMs: median(values),
  maxMs: Math.max(...values),
  thresholdMs: THRESHOLD_MS,
  pass: median(values) < THRESHOLD_MS && Math.max(...values) < THRESHOLD_MS,
};
if (out) writeFileSync(out, `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify({ medianMs: summary.medianMs, maxMs: summary.maxMs, pass: summary.pass, values }));
