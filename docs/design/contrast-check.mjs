#!/usr/bin/env node
// Kiểm tra tương phản WCAG 2.x cho mọi cặp chữ–nền được phép dùng trong Kinetiq.
// Màu đọc thẳng từ apps/web/src/styles/tokens.css để báo cáo không lệch với token.
//
//   node docs/design/contrast-check.mjs          in bảng, thoát 1 nếu có cặp dưới ngưỡng
//   node docs/design/contrast-check.mjs --write  ghi lại docs/design/contrast-report.md

/* global console, process */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const tokensPath = resolve(here, "../../apps/web/src/styles/tokens.css");
const reportPath = resolve(here, "contrast-report.md");

// Ngưỡng WCAG 2.x: 1.4.3 chữ thường 4,5:1; chữ lớn 3:1; 1.4.11 thành phần phi văn bản 3:1.
const KIND = {
  text: { min: 4.5, label: "Chữ thường" },
  large: { min: 3, label: "Chữ lớn (≥ 24px, hoặc ≥ 18,66px đậm)" },
  graphic: { min: 3, label: "Nét biểu đồ, vòng điểm, viền, vòng tiêu điểm" },
};

const NEUTRAL_BGS = ["bg", "surface", "surface-raised", "surface-pressed"];
const ENERGY_BANDS = ["full", "ok", "low", "drained"];
const SOFT = { good: "recovery-good-soft", fair: "recovery-fair-soft", low: "recovery-low-soft" };
const STRESS_BAND_TOKENS = ["stress-rest", "stress-low", "stress-medium", "stress-high"];
const ENERGY_BAND_TOKENS = ENERGY_BANDS.map((band) => `energy-${band}`);
const CHART_SERIES_TOKENS = [
  "text",
  "recovery-good",
  "recovery-fair",
  "recovery-low",
  "strain",
  "sleep",
  "stress",
  ...STRESS_BAND_TOKENS,
  ...ENERGY_BAND_TOKENS,
  "activity",
  "unmeasured",
];

/** Danh sách cặp được phép dùng: [chữ hoặc nét, nền, loại, ghi chú]. */
function allowedPairs() {
  const pairs = [];
  const onEachNeutral = (fg, kind, note) => {
    for (const bg of NEUTRAL_BGS) pairs.push([fg, bg, kind, note]);
  };

  onEachNeutral("text", "text", "Chữ chính");
  onEachNeutral("text-muted", "text", "Chữ phụ, nhãn trục");
  onEachNeutral("text-subtle", "text", "Chú thích, mốc thời gian");

  for (const status of ["recovery-good", "recovery-fair", "recovery-low"]) {
    onEachNeutral(status, "text", "Nhãn trạng thái hồi phục, luôn kèm chữ và biểu tượng");
  }
  for (const [key, soft] of Object.entries(SOFT)) {
    pairs.push([`recovery-${key}`, soft, "text", "Chip trạng thái: chữ màu trên nền nhạt cùng tông"]);
    pairs.push(["text", soft, "text", "Chữ chính trong thẻ cảnh báo cùng tông"]);
  }
  for (const status of ["recovery-good", "recovery-fair", "recovery-low"]) {
    pairs.push(["on-status", status, "text", "Chữ tối trên khối màu trạng thái đặc"]);
  }

  onEachNeutral("attention", "text", "Cờ cần chú ý hoặc cần soát, luôn kèm chữ và biểu tượng");
  pairs.push(["attention", "attention-soft", "text", "Huy hiệu cần chú ý: chữ màu trên nền nhạt cùng tông"]);
  pairs.push(["text", "attention-soft", "text", "Chữ chính trong thẻ cần soát"]);
  pairs.push(["text-muted", "attention-soft", "text", "Chữ phụ trong thẻ cần soát"]);
  pairs.push(["attention", "attention-soft", "graphic", "Viền 1px của thẻ dòng cần soát"]);

  for (const metric of ["strain", "sleep", "stress"]) {
    onEachNeutral(metric, "text", "Nhãn và số của chỉ số");
  }
  for (const band of ENERGY_BANDS) {
    onEachNeutral(`energy-${band}`, "text", "Số, nhãn dải và đường Năng lượng, luôn kèm chữ hoặc biểu tượng pin");
  }
  onEachNeutral("danger", "text", "Thông báo lỗi biểu mẫu");
  onEachNeutral("success", "text", "Thông báo thành công");

  pairs.push(["on-action", "action", "text", "Nút hành động chính"]);

  for (const stroke of [
    "recovery-good",
    "recovery-fair",
    "recovery-low",
    "strain",
    "sleep",
    "stress",
    ...ENERGY_BAND_TOKENS,
  ]) {
    pairs.push([stroke, "ring-track", "graphic", "Cung vòng điểm trên đường nền"]);
  }
  pairs.push(["text-subtle", "ring-track", "graphic", "Cung và thanh tiến độ khi đang học nền (chưa có điểm)"]);
  onEachNeutral("border-strong", "graphic", "Viền ô nhập, công tắc, ô chọn");

  // Biểu đồ E5 (docs/design/charts.md). Dải Căng thẳng và Năng lượng dùng làm cả chữ (số, nhãn dải
  // trong chú giải và chip) lẫn nét (cột, đường), nên đo ở ngưỡng chữ thường, cao hơn ngưỡng nét.
  for (const band of STRESS_BAND_TOKENS) onEachNeutral(band, "text", "Số, nhãn dải và cột Căng thẳng");
  for (const band of STRESS_BAND_TOKENS) {
    pairs.push([band, "ring-track", "graphic", "Cung vòng nhỏ, thanh thời gian theo dải trên đường nền"]);
  }
  onEachNeutral("activity", "graphic", "Khoảng Vận động trên trục 24 giờ: nền gạch chéo, ô chú giải");
  onEachNeutral("unmeasured", "graphic", "Khoảng Không đo trên trục 24 giờ: gạch chéo, ô chú giải");
  // Mọi nét dữ liệu có thể nằm trên dải nền cá nhân μ±σ; mép dải là nét đứt text-subtle.
  for (const stroke of CHART_SERIES_TOKENS) {
    pairs.push([stroke, "chart-baseline", "graphic", "Nét dữ liệu vẽ chồng lên dải nền cá nhân"]);
  }
  pairs.push(["text-subtle", "chart-baseline", "graphic", "Mép nét đứt của dải nền cá nhân"]);
  // Vòng tiêu điểm luôn cách thành phần 2px (outline-offset) nên nằm trên nền trung tính,
  // kể cả quanh nút hành động sáng màu.
  onEachNeutral("focus", "graphic", "Vòng tiêu điểm bàn phím, outline-offset 2px");

  return pairs;
}

function readTokens(css) {
  const theme = css.match(/@theme[^{]*\{([\s\S]*?)\n\}/);
  if (!theme) throw new Error("Không tìm thấy khối @theme trong tokens.css");
  const tokens = new Map();
  for (const m of theme[1].matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    tokens.set(m[1], m[2].trim());
  }
  return tokens;
}

function resolveHex(tokens, name, seen = new Set()) {
  const raw = tokens.get(name);
  if (raw === undefined) throw new Error(`Thiếu token --color-${name}`);
  const ref = raw.match(/^var\(--color-([a-z0-9-]+)\)$/);
  if (ref) {
    if (seen.has(name)) throw new Error(`Token vòng lặp: --color-${name}`);
    seen.add(name);
    return resolveHex(tokens, ref[1], seen);
  }
  if (!/^#[0-9a-f]{6}$/i.test(raw)) {
    throw new Error(`--color-${name} phải là hex đặc 6 ký tự, đang là "${raw}"`);
  }
  return raw.toLowerCase();
}

function channel(c8) {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = channel((n >> 16) & 0xff);
  const g = channel((n >> 8) & 0xff);
  const b = channel(n & 0xff);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const fmt = (n) => n.toFixed(2).replace(".", ",");

function evaluate() {
  const tokens = readTokens(readFileSync(tokensPath, "utf8"));
  const rows = allowedPairs().map(([fg, bg, kind, note]) => {
    const fgHex = resolveHex(tokens, fg);
    const bgHex = resolveHex(tokens, bg);
    const ratio = contrastRatio(fgHex, bgHex);
    // Làm tròn xuống 2 chữ số để không "đạt" nhờ làm tròn lên.
    const shown = Math.floor(ratio * 100) / 100;
    return { fg, bg, fgHex, bgHex, kind, note, ratio: shown, pass: shown >= KIND[kind].min };
  });
  return { tokens, rows };
}

function renderReport(rows) {
  const lines = [
    "# Báo cáo tương phản màu",
    "",
    "Tệp này do `node docs/design/contrast-check.mjs --write` sinh ra; không sửa tay.",
    "Màu đọc từ `apps/web/src/styles/tokens.css`, tỉ lệ tính theo công thức độ chói tương đối",
    "của WCAG 2.x, làm tròn xuống hai chữ số.",
    "",
    "Ngưỡng:",
    "",
    ...Object.values(KIND).map((k) => `- ${k.label}: tối thiểu ${fmt(k.min)}:1`),
    "",
    "Chỉ những cặp dưới đây được phép dùng. Cặp mới phải thêm vào `allowedPairs()` trong script và",
    "chạy lại trước khi đưa vào giao diện. `--color-border`, `--color-ring-track` và nền",
    "`--color-chart-baseline` chỉ trang trí, không mang thông tin một mình, nên không nằm trong bảng với",
    "vai trò nét chính (mép dải nền là nét đứt `text-subtle`, có đo).",
    "",
    "## Trạng thái hồi phục không chỉ dựa vào màu",
    "",
    "| Điểm | Token | Chữ đi kèm | Biểu tượng |",
    "|---|---|---|---|",
    "| 67–100 | `--color-recovery-good` | Hồi phục tốt | dấu tích trong vòng tròn |",
    "| 34–66 | `--color-recovery-fair` | Hồi phục vừa | gạch ngang trong vòng tròn |",
    "| 0–33 | `--color-recovery-low` | Cần nghỉ ngơi | chấm than trong tam giác |",
    "",
    "## Dải Giấc ngủ và mức Strain không chỉ dựa vào màu",
    "",
    "Giấc ngủ giữ màu `--color-sleep`, Strain giữ màu `--color-strain` ở mọi dải; dải phân biệt bằng",
    "chữ và biểu tượng. Quy tắc đầy đủ: [`score-bands.md`](score-bands.md).",
    "",
    "| Điểm | Token | Chữ đi kèm | Biểu tượng |",
    "|---|---|---|---|",
    "| Giấc ngủ 85–100 | `--color-sleep` | Tối ưu | dấu tích trong vòng tròn |",
    "| Giấc ngủ 70–84 | `--color-sleep` | Đủ | gạch ngang trong vòng tròn |",
    "| Giấc ngủ 0–69 | `--color-sleep` | Thiếu | chấm than trong tam giác |",
    "| Strain 18,0–21,0 | `--color-strain` | Rất cao | bốn vạch sóng |",
    "| Strain 14,0–17,9 | `--color-strain` | Cao | ba vạch sóng |",
    "| Strain 10,0–13,9 | `--color-strain` | Vừa | hai vạch sóng |",
    "| Strain 6,0–9,9 | `--color-strain` | Nhẹ | một vạch sóng |",
    "| Strain 0,0–5,9 | `--color-strain` | Ít vận động | vòng tròn nét đứt |",
    "",
    "## Dải Năng lượng không chỉ dựa vào màu",
    "",
    "Mỗi dải có token riêng (`--color-energy-*`), nhãn chữ và biểu tượng pin. Quy tắc đầy đủ:",
    "[`energy-ring.md`](energy-ring.md).",
    "",
    "| Số hiển thị | Token | Chữ đi kèm | Biểu tượng |",
    "|---|---|---|---|",
    "| 76–100 | `--color-energy-full` | Dồi dào | pin đầy |",
    "| 51–75 | `--color-energy-ok` | Ổn | pin nửa |",
    "| 26–50 | `--color-energy-low` | Đang cạn | pin yếu |",
    "| 0–25 | `--color-energy-drained` | Cần nghỉ | pin kèm dấu cảnh báo |",
    "",
    "## Dải Căng thẳng và Năng lượng không chỉ dựa vào màu",
    "",
    "Trên biểu đồ, dải còn đọc được từ vị trí theo trục số 0–100 có vạch 25, 50, 75; ở mọi nơi khác,",
    "màu luôn đi kèm chữ. Vận động và Không đo dùng thêm mẫu gạch chéo. Quy tắc đầy đủ:",
    "[`charts.md`](charts.md).",
    "",
    "| Giá trị | Token | Chữ đi kèm | Mẫu |",
    "|---|---|---|---|",
    "| Căng thẳng 0–25 | `--color-stress-rest` | Nghỉ | cột đặc |",
    "| Căng thẳng 26–50 | `--color-stress-low` | Thấp | cột đặc |",
    "| Căng thẳng 51–75 | `--color-stress-medium` | Vừa | cột đặc |",
    "| Căng thẳng 76–100 | `--color-stress-high` | Cao | cột đặc |",
    "| Mẫu vận động | `--color-activity` | Vận động | gạch chéo trên nền đặc cùng màu viền |",
    "| Không có nhịp tim | `--color-unmeasured` | Không đo | chỉ gạch chéo, không nền |",
    "| Năng lượng 76–100 | `--color-energy-full` | Dồi dào | đường liền |",
    "| Năng lượng 51–75 | `--color-energy-ok` | Ổn | đường liền |",
    "| Năng lượng 26–50 | `--color-energy-low` | Đang cạn | đường liền |",
    "| Năng lượng 0–25 (Kinetiq 5–25) | `--color-energy-drained` | Cần nghỉ | đường liền |",
    "| Dải nền cá nhân μ±σ | `--color-chart-baseline` | Nền của bạn 49–60 ms | nền đặc, mép nét đứt `text-subtle` |",
    "",
    "## Bảng cặp màu",
    "",
    "| Chữ / nét | Nền | Loại | Tỉ lệ | Ngưỡng | Kết quả | Dùng cho |",
    "|---|---|---|---|---|---|---|",
  ];
  for (const r of rows) {
    lines.push(
      `| \`${r.fg}\` ${r.fgHex} | \`${r.bg}\` ${r.bgHex} | ${r.kind === "text" ? "Chữ thường" : r.kind === "large" ? "Chữ lớn" : "Phi văn bản"} | ${fmt(r.ratio)}:1 | ${fmt(KIND[r.kind].min)}:1 | ${r.pass ? "Đạt" : "KHÔNG ĐẠT"} | ${r.note} |`,
    );
  }
  const failed = rows.filter((r) => !r.pass).length;
  const min = Math.min(...rows.map((r) => r.ratio));
  lines.push("", `Tổng: ${rows.length} cặp, ${rows.length - failed} đạt, ${failed} không đạt. Tỉ lệ thấp nhất ${fmt(min)}:1.`, "");
  return lines.join("\n");
}

function main() {
  const { rows } = evaluate();
  for (const r of rows) {
    const mark = r.pass ? "ĐẠT " : "LỖI ";
    console.log(`${mark} ${fmt(r.ratio).padStart(6)}:1 (≥ ${fmt(KIND[r.kind].min)})  ${r.fg} trên ${r.bg}`);
  }
  const failed = rows.filter((r) => !r.pass);
  console.log(`\n${rows.length} cặp, ${rows.length - failed.length} đạt, ${failed.length} không đạt.`);
  if (process.argv.includes("--write")) {
    writeFileSync(reportPath, renderReport(rows));
    console.log(`Đã ghi ${reportPath}`);
  }
  if (failed.length > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
