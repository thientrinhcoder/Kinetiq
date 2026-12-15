// Chụp mockup E8 ở 402×874 và 430×932 (@2x), in và ghi số đo: cuộn ngang, vùng chạm dưới 44, đáy dòng đầu của thẻ
// lời khuyên so với đỉnh thanh đáy. Playwright Chromium trả env(safe-area-inset-*) = 0 nên chèn safe-area của máy thật.
// Không cài Playwright vào repo: truyền đường dẫn module có sẵn (và trình duyệt nếu bản cache khác phiên bản), ví dụ
//   CHROME_BIN=<chrome-headless-shell> node render-screenshots.cjs <đường dẫn module playwright>
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(process.argv[2] || "playwright");

const dir = __dirname;
const DEVICES = [
  { tag: "402", width: 402, height: 874, safeTop: 62, safeBottom: 34 },
  { tag: "430", width: 430, height: 932, safeTop: 59, safeBottom: 34 },
];
// [tệp, neo cuộn tới (null = đầu trang), chụp thêm cả trang ở 402, tên ảnh nếu khác tên tệp]
const PAGES = [
  ["advice-morning", null, true],
  ["advice-training", "#khuyen-nghi", false],
  ["advice-evening", "#khuyen-nghi", true],
  ["advice-fallback", null, true],
  ["advice-alert-safety", "#khuyen-nghi", true],
  ["advice-states", null, true],
  ["safety-profile-card", "#gioi-han", false],
  ["safety-profile-form", null, true],
  ["habit-impact", null, true],
  ["habit-impact", "#h-magie", false, "habit-impact-insufficient"],
  ["habit-impact-empty", null, false],
  ["weekly-summary", "#tong-ket-tuan", true],
];

(async () => {
  const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {});
  const report = {};
  for (const dev of DEVICES) {
    for (const reduced of [false, true]) {
      if (reduced && dev.tag !== "402") continue;
      const ctx = await browser.newContext({
        viewport: { width: dev.width, height: dev.height },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: "vi-VN",
        timezoneId: "Asia/Ho_Chi_Minh",
        reducedMotion: reduced ? "reduce" : "no-preference",
      });
      for (const [name, anchor, full, out = name] of PAGES) {
        if (!fs.existsSync(path.join(dir, name + ".html"))) continue;
        const page = await ctx.newPage();
        await page.goto("file://" + path.join(dir, name + ".html"));
        await page.addStyleTag({ content: `:root{--safe-top:${dev.safeTop}px;--safe-bottom:${dev.safeBottom}px}` });
        const m = await page.evaluate(({ anchor, safeBottom, height }) => {
          const doc = document.documentElement;
          const small = [];
          for (const el of document.querySelectorAll("a, button, input, select, textarea, [role=link], [role=switch], label.opt, summary")) {
            if (el.closest('[aria-hidden="true"], nav.tab')) continue;
            const r = el.getBoundingClientRect();
            if (r.width === 0 || el.type === "hidden") continue;
            const t = el.matches("input, select") ? (el.closest(".box, label.opt") || el).getBoundingClientRect() : r;
            if (t.width < 44 || t.height < 44) small.push(`${(el.getAttribute("aria-label") || el.textContent).trim().slice(0, 32)} ${Math.round(t.width)}×${Math.round(t.height)}`);
          }
          const overflow = [];
          for (const el of document.querySelectorAll("main *")) {
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== "visible" && el.clientWidth > 0) overflow.push(el.className || el.tagName);
          }
          const out = { hScroll: doc.scrollWidth > doc.clientWidth, smallTargets: small, clipped: overflow };
          const tabTop = height - safeBottom - 64;
          const firstLine = document.querySelector("#khuyen-nghi .sec .rx-title, #khuyen-nghi .sec .lines li, #khuyen-nghi .tiles");
          if (firstLine && !anchor) out.firstSectionLineBottom = { y: Math.round(firstLine.getBoundingClientRect().bottom), tabbarTop: tabTop };
          const card = document.querySelector("#khuyen-nghi");
          if (card) out.cardHeight = Math.round(card.getBoundingClientRect().height);
          out.pageHeight = doc.scrollHeight;
          if (anchor) {
            const a = document.querySelector(anchor);
            window.scrollTo(0, a.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(doc).getPropertyValue("--safe-top")) + 52 + 8));
          }
          return out;
        }, { anchor, safeBottom: dev.safeBottom, height: dev.height });
        const suffix = reduced ? "402-reduced" : dev.tag;
        report[`${out}@${suffix}`] = m;
        if (!reduced) await page.screenshot({ path: path.join(dir, `${out}-${dev.tag}.png`) });
        if (full && dev.tag === "402" && !reduced) {
          await page.evaluate(() => { window.scrollTo(0, 0); for (const el of document.querySelectorAll("nav.tab, .home")) el.style.display = "none"; document.querySelector(".status").style.position = "absolute"; document.querySelector("header.app").style.position = "static"; });
          await page.screenshot({ path: path.join(dir, `${out}-402-full.png`), fullPage: true });
        }
        await page.close();
      }
      await ctx.close();
    }
  }
  await browser.close();
  fs.writeFileSync(path.join(dir, "measurements.json"), JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
})();
