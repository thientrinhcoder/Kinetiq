// Chụp năm mockup ở 402×874 @2x và in số đo (vùng chạm < 44, cuộn ngang, chiều cao tấm).
// Không cài Playwright vào repo: truyền đường dẫn module có sẵn, ví dụ
//   CHROME_BIN=<chrome-headless-shell> node render-screenshots.cjs "$PWD" <đường dẫn playwright-core>
const path = require("node:path");
const dir = process.argv[2];
const { chromium } = require(process.argv[3] || "playwright");

const shots = [
  ["journal-catalog", null],
  ["journal-dose-sheet", null],
  ["journal-form-evening", null],
  ["journal-backfill-card", null],
  ["journal-history", "#lich-su"],
];

(async () => {
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const ctx = await browser.newContext({
    viewport: { width: 402, height: 874 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
  });
  const report = {};
  for (const [name, anchor] of shots) {
    const page = await ctx.newPage();
    await page.goto("file://" + path.join(dir, name + ".html"));
    if (anchor) await page.evaluate((a) => document.querySelector(a).scrollIntoView(), anchor);
    report[name] = await page.evaluate(() => {
      const doc = document.documentElement;
      const small = [];
      for (const el of document.querySelectorAll("button, a, input, select, label.tap, [role=radio], [role=switch]")) {
        if (el.closest('[aria-hidden="true"]')) continue;
        const r = el.getBoundingClientRect();
        if (r.width === 0) continue;
        const target = el.matches("input, select") ? el.closest(".box, .qbox") || el : el;
        const t = target.getBoundingClientRect();
        if (t.width < 44 || t.height < 44) small.push(`${el.tagName} "${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 30)}" ${Math.round(t.width)}×${Math.round(t.height)}`);
      }
      const sheet = document.querySelector(".sheet");
      const out = { hScroll: doc.scrollWidth > doc.clientWidth, smallTargets: small };
      if (sheet) {
        const r = sheet.getBoundingClientRect();
        out.sheet = { top: Math.round(r.top), height: Math.round(r.height), scrollHeight: sheet.scrollHeight, clientHeight: sheet.clientHeight };
        const foot = sheet.querySelector(".foot");
        const rows = sheet.querySelectorAll(".jlist > li");
        if (rows.length) {
          const last = rows[rows.length - 1].getBoundingClientRect();
          out.rows = rows.length;
          out.lastRowBottom = Math.round(last.bottom);
          out.footTop = foot ? Math.round(foot.getBoundingClientRect().top) : null;
        }
      }
      const pf = document.querySelector(".pfoot");
      if (pf) {
        const rows = document.querySelectorAll("main .jlist > li");
        out.pageRows = rows.length;
        out.pageLastRowBottomUnscrolled = Math.round(rows[rows.length - 1].getBoundingClientRect().bottom + window.scrollY);
        out.pageFormTop = Math.round(document.querySelector("#hom-nay").getBoundingClientRect().top + window.scrollY);
      }
      return out;
    });
    await page.screenshot({ path: path.join(dir, name + ".png") });
    await page.close();
  }
  await browser.close();
  console.log(JSON.stringify(report, null, 2));
})();
