#!/usr/bin/env node
// Sinh docs/design/metric-dictionary.md từ METRIC_CATALOG của @kinetiq/contracts (bản build) và bộ định
// dạng thật của web (apps/web/src/lib/format). Không chép tay mã, tên, đơn vị hay ví dụ: mọi ví dụ lấy từ
// giá trị của fixture màn đầy đủ và chi tiết hoạt động, định dạng bằng đúng hàm giao diện dùng.
//
//   pnpm build                                    (một lần, để có packages/contracts/dist)
//   node docs/design/metric-dictionary.mjs        ghi lại docs/design/metric-dictionary.md
//   node docs/design/metric-dictionary.mjs --check  không ghi; thoát 1 nếu tệp lệch hoặc thiếu bản dịch
//
// Bản dịch nhãn chữ Garmin, nhãn dải và lời trạng thái nằm ở module thời chạy của web
// `apps/web/src/lib/metrics/labels.ts` (một nguồn cho giao diện và từ điển); tệp này nạp module đó. Phần
// do thiết kế sở hữu ở đầu tệp: vị trí của mã danh sách và chuỗi, chữ thay cho mã không hỗ trợ. `--check`
// đối chiếu tất cả với enum và fixture của contracts. Import tệp này (ví dụ để đọc LABELS_VI) không ghi gì;
// chỉ chạy trực tiếp mới sinh hoặc kiểm.

/* global console, process */
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire, register } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const outPath = resolve(here, "metric-dictionary.md");

// ---------------------------------------------------------------------------------------------------
// Dữ liệu thiết kế
// ---------------------------------------------------------------------------------------------------

/** Mã `label` không cần bảng dịch, kèm lý do. */
const LABELS_NOT_TRANSLATED = {
  "fitness.training_status": "`unsupported`: gói Personal không trả",
  "device.model": "`unsupported`; nếu sau này có, là tên riêng của thiết bị (Fenix 8, Cirqa), giữ nguyên",
};

/** Mã `unsupported` hiện chữ riêng thay cho `Thiết bị không hỗ trợ`. */
const UNSUPPORTED_OVERRIDES = {
  "workout.route": "Chưa hỗ trợ bản đồ",
  "sleep.hypnogram": "Thay bằng cột giai đoạn ngủ (charts.md §6)",
};

/** Mã `series`: thành phần vẽ trong docs/design/charts.md. */
const SERIES_CHARTS = {
  "sleep.hypnogram": "Không vẽ: gói Personal không có giai đoạn theo phút",
  "hrv.night_series": "Đường trong đêm (charts.md §5), trục theo giờ ngủ",
  "spo2.hourly": "Đường trong ngày 24 giờ (charts.md §5)",
  "hr.series": "Đường trong ngày 24 giờ (charts.md §5)",
  "stress.vendor_series": "Không vẽ: gói Personal không có stress theo giờ; trục 24 giờ dùng Căng thẳng tự tính",
  "energy.vendor_series": "Đường phụ trong ngày 24 giờ để đối chiếu (charts.md §5)",
  "workout.route": "Không vẽ: ô `Chưa hỗ trợ bản đồ` (charts.md §8)",
};

/** Mã `list`: trường riêng của phản hồi màn chứa dữ liệu và một ví dụ hiển thị. */
const LIST_FIELDS = {
  "nap.sessions": { field: "`naps`", example: "13:10–13:35 · 25p" },
  "hr.abnormal_events": { field: "`abnormalHr.events`", example: "14:22 · 128 nhịp/phút" },
  "energy.vendor_events": { field: "`bodyBatteryEvents`", example: "Ngủ trưa · 25p · +6" },
  "fitness.vendor_age.components": { field: "`fitnessAgeComponents`", example: "BMI 22,6 · 52 nhịp/phút" },
  "zones.floor": { field: "`hrZoneFloors`", example: "Vùng 2 từ 129 nhịp/phút" },
  "workout.hr_zone_time": { field: "`hrZones`", example: "Vùng 2 · 32p" },
  "workout.power_zone_time": { field: "`powerZones`", example: "Vùng 3 · 18p" },
  "workout.splits": { field: "`laps`", example: "Đoạn 3 · 1,0 km · 5:12/km" },
  "workout.best_splits": { field: "`bestSplits`", example: "5 km · 26:48" },
  "workout.strength_sets": { field: "`strengthSets`", example: "Squat · 4 hiệp × 8 lần · 60 kg" },
  "workout.plan_steps": { field: "`planSteps`", example: "Bước 2 · Chạy 20p · Vùng 2" },
};

const SOURCE_VI = { G: "Garmin", T: "Kinetiq tự tính", N: "Người dùng nhập" };
const SCREEN_TITLES = {
  sleep: "Giấc ngủ",
  recovery: "Hồi phục",
  strain: "Strain",
  stress: "Stress và năng lượng",
  fitness: "Thể lực",
  body: "Sinh hoạt và cơ thể",
  activity: "Chi tiết hoạt động",
};
const SCREEN_ORDER = ["sleep", "recovery", "strain", "stress", "fitness", "body", "activity"];

// ---------------------------------------------------------------------------------------------------
// Nạp contracts (bản build) và bộ định dạng của web (TypeScript, Node tự bỏ kiểu)
// ---------------------------------------------------------------------------------------------------

// Bộ định dạng web import không đuôi (`./constants`); thêm `.ts` cho đường dẫn tương đối không đuôi.
register(
  "data:text/javascript," +
    encodeURIComponent(
      "export async function resolve(s, c, next) { try { return await next(s, c); } catch (e) {" +
        " if (/^\\.\\.?\\//.test(s) && !/\\.[cm]?[jt]sx?$/.test(s)) return next(s + '.ts', c); throw e; } }",
    ),
);

const requireFromWeb = createRequire(resolve(root, "apps/web/package.json"));
async function load(specifier) {
  try {
    return await import(pathToFileURL(requireFromWeb.resolve(specifier)).href);
  } catch (error) {
    throw new Error(`Không nạp được ${specifier}. Chạy \`pnpm build\` ở gốc repo trước. (${error.message})`);
  }
}
const contracts = await load("@kinetiq/contracts");
const fixtures = await load("@kinetiq/contracts/fixtures");
const fmt = await import(pathToFileURL(resolve(root, "apps/web/src/lib/format/index.ts")).href);
const labels = await import(pathToFileURL(resolve(root, "apps/web/src/lib/metrics/labels.ts")).href);

export const {
  LABELS_VI,
  LABEL_FALLBACK_VI,
  STRESS_BAND_LABELS_VI,
  ENERGY_BAND_LABELS_VI,
  STRESS_EXTRA_LABELS_VI,
  STATUS_LABELS_VI,
} = labels;

// ---------------------------------------------------------------------------------------------------
// Định dạng theo `format` của danh mục
// ---------------------------------------------------------------------------------------------------

// Mọi định dạng đi qua `formatMetric*` của @/lib/format, đúng hàm giao diện dùng (thời lượng đọc `unit`
// phút hoặc giây của danh mục).
const formatValue = (def, value) => fmt.formatMetricValue(def, value);
const formatRangeValue = (def, range) => fmt.formatMetricRange(def, range.low, range.high);
const formatDeltaValue = (def, delta) => fmt.formatMetricDelta(def, delta);
const translateLabel = (code, raw) => labels.translateLabel(code, raw);

// ---------------------------------------------------------------------------------------------------
// Thu giá trị mẫu từ fixture
// ---------------------------------------------------------------------------------------------------

function sampleValues() {
  const samples = new Map();
  const take = (m) => {
    if (m.status !== "ok") return;
    if (!samples.has(m.code)) samples.set(m.code, m);
  };
  for (const screen of Object.values(fixtures.metricScreenFullFixtures)) screen.metrics.forEach(take);
  for (const activity of fixtures.activityDetailFixtures) activity.metrics.forEach(take);
  return samples;
}

/** Mọi nhãn chữ Garmin xuất hiện trong fixture (mọi kịch bản), để kiểm bảng dịch. */
function fixtureLabelTexts() {
  const texts = new Map();
  const scan = (m) => {
    if (m.status !== "ok" || typeof m.text !== "string") return;
    if (!texts.has(m.code)) texts.set(m.code, new Set());
    texts.get(m.code).add(m.text);
  };
  const groups = [
    fixtures.metricScreenFullFixtures,
    fixtures.metricScreenLearningFixtures,
    fixtures.metricScreenCirqaFixtures,
    fixtures.metricScreenNoDataFixtures,
  ];
  for (const group of groups) for (const screen of Object.values(group)) screen.metrics.forEach(scan);
  for (const activity of fixtures.activityDetailFixtures) activity.metrics.forEach(scan);
  const events = [
    ...Object.values(fixtures.metricScreenFullFixtures),
    ...Object.values(fixtures.metricScreenLearningFixtures),
    ...Object.values(fixtures.metricScreenCirqaFixtures),
    ...Object.values(fixtures.metricScreenNoDataFixtures),
  ].flatMap((screen) => screen.bodyBatteryEvents ?? []);
  for (const event of events) {
    if (!texts.has("energy.vendor_events")) texts.set("energy.vendor_events", new Set());
    texts.get("energy.vendor_events").add(event.type);
  }
  for (const phase of contracts.CyclePhaseSchema.options) {
    if (!texts.has("cycle.phase")) texts.set("cycle.phase", new Set());
    texts.get("cycle.phase").add(phase);
  }
  return texts;
}

// ---------------------------------------------------------------------------------------------------
// Dựng bảng
// ---------------------------------------------------------------------------------------------------

const code = (s) => `\`${s}\``;

function exampleFor(item, sample) {
  if (item.support === "unsupported") return UNSUPPORTED_OVERRIDES[item.code] ?? STATUS_LABELS_VI.unsupported;
  if (item.format === "series") return "Chuỗi trong ngày";
  if (item.format === "list") return LIST_FIELDS[item.code]?.example ?? fmt.EMPTY_VALUE;
  if (!sample) return fmt.EMPTY_VALUE;
  if (item.format === "label") return `${translateLabel(item.code, sample.text)} (${code(sample.text)})`;
  if (sample.value === null && sample.range) return formatRangeValue(item, sample.range);
  const value = formatValue(item, sample.value);
  return sample.range ? `${value}; khoảng ${formatRangeValue(item, sample.range)}` : value;
}

function deltaFor(item, sample) {
  if (!item.trend || !sample?.baseline || typeof sample.value !== "number") return fmt.EMPTY_VALUE;
  return `${formatDeltaValue(item, sample.value - sample.baseline.mean)} so với nền`;
}

function whereFor(item) {
  if (item.format === "series") return SERIES_CHARTS[item.code] ?? fmt.EMPTY_VALUE;
  if (item.format === "list") return LIST_FIELDS[item.code] ? `Trường ${LIST_FIELDS[item.code].field}` : fmt.EMPTY_VALUE;
  return "`metrics`";
}

const escapeCell = (s) => String(s).replaceAll("|", "\\|");

function renderCatalog(items, samples) {
  const lines = [];
  for (const screen of SCREEN_ORDER) {
    const rows = items.filter((i) => i.screen === screen);
    lines.push(`### ${SCREEN_TITLES[screen]} (${code(screen)}, ${rows.length} mã)`, "");
    lines.push("| Mã | Tên tiếng Việt | Đơn vị API | Định dạng | Ví dụ hiển thị | So với nền | Nguồn | Hỗ trợ | Xu hướng | Nằm ở |");
    lines.push("|---|---|---|---|---|---|---|---|---|---|");
    for (const item of rows) {
      const sample = samples.get(item.code);
      lines.push(
        `| ${[
          code(item.code),
          item.nameVi,
          item.unit ?? fmt.EMPTY_VALUE,
          code(item.format),
          exampleFor(item, sample),
          deltaFor(item, sample),
          SOURCE_VI[item.source],
          item.support === "supported" ? "Có" : "Không",
          item.trend ? "7/30/90" : fmt.EMPTY_VALUE,
          whereFor(item),
        ]
          .map(escapeCell)
          .join(" | ")} |`,
      );
    }
    lines.push("");
  }
  return lines;
}

function renderFormatRules() {
  const at = new Date("2026-11-14T15:45:00Z");
  const rows = [
    ["`duration`", "`formatDuration(432)`, `formatDuration(45)`", `${fmt.formatDuration(432)}, ${fmt.formatDuration(45)}`],
    ["`clock`", "`formatClock(-30)`, `formatClock(1365)`", `${fmt.formatClock(-30)}, ${fmt.formatClock(1365)}`],
    ["`integer`", "`formatNumber(8432)`", fmt.formatNumber(8432)],
    ["`decimal1`", "`formatNumber(12.4, { fractionDigits: 1 })`", fmt.formatNumber(12.4, { fractionDigits: 1 })],
    ["`decimal2`", "`formatNumber(1.05, { fractionDigits: 2 })`", fmt.formatNumber(1.05, { fractionDigits: 2 })],
    ["`percent`", "`formatPercent(72)`", fmt.formatPercent(72)],
    ["`steps`", "`formatWithUnit(8432, \"bước\")`", fmt.formatWithUnit(8432, "bước")],
    ["`bpm`", "`formatWithUnit(54, \"nhịp/phút\")`", fmt.formatWithUnit(54, "nhịp/phút")],
    ["`brpm`", "`formatWithUnit(14.2, \"nhịp thở/phút\", { fractionDigits: 1 })`", fmt.formatWithUnit(14.2, "nhịp thở/phút", { fractionDigits: 1 })],
    ["`ms`", "`formatWithUnit(58, \"ms\")`", fmt.formatWithUnit(58, "ms")],
    ["`kcal`", "`formatWithUnit(2140, \"kcal\")`", fmt.formatWithUnit(2140, "kcal")],
    ["`distance`", "`formatDistance(5240)` (mét)", fmt.formatDistance(5240)],
    ["`pace`", "`formatPace(3.01)` (m/s)", fmt.formatPace(3.01)],
    ["`label`", "`BALANCED` của `hrv.vendor_status`", translateLabel("hrv.vendor_status", "BALANCED")],
    ["Chênh lệch", "`formatDelta(4, \"ms\")`, `formatDelta(-3, \"nhịp/phút\")`", `${fmt.formatDelta(4, "ms")}, ${fmt.formatDelta(-3, "nhịp/phút")}`],
    ["Chênh thời lượng", "`formatDurationDelta(12)`, `formatDurationDelta(-65)`", `${fmt.formatDurationDelta(12)}, ${fmt.formatDurationDelta(-65)}`],
    ["Khoảng", "`formatRange(12, 14)`, `formatRange(48, 60, \"ms\")`", `${fmt.formatRange(12, 14)}, ${fmt.formatRange(48, 60, "ms")}`],
    ["Ngày, giờ", "`formatDate`, `formatTime` của `2026-11-14T15:45:00Z`", `${fmt.formatDate(at)}, ${fmt.formatTime(at)}`],
    ["Thiếu", "`null`, `NaN`", fmt.formatNumber(null)],
  ];
  return [
    "| Định dạng | Đầu vào | Kết quả |",
    "|---|---|---|",
    ...rows.map((r) => `| ${r.map(escapeCell).join(" | ")} |`),
  ];
}

function renderLabels(items) {
  const lines = [];
  for (const item of items.filter((i) => i.format === "label")) {
    if (LABELS_NOT_TRANSLATED[item.code]) continue;
    lines.push(`### ${code(item.code)}: ${item.nameVi}`, "", "| Garmin trả | Hiển thị |", "|---|---|");
    for (const [raw, vi] of Object.entries(LABELS_VI[item.code] ?? {})) lines.push(`| ${code(raw)} | ${vi} |`);
    lines.push("");
  }
  for (const item of items.filter((i) => i.format === "list" && LABELS_VI[i.code])) {
    lines.push(`### ${code(item.code)}: ${item.nameVi} (trường ${code("type")})`, "", "| Garmin trả | Hiển thị |", "|---|---|");
    for (const [raw, vi] of Object.entries(LABELS_VI[item.code])) lines.push(`| ${code(raw)} | ${vi} |`);
    lines.push("");
  }
  lines.push("Mã `label` không cần bảng dịch:", "");
  for (const [c, why] of Object.entries(LABELS_NOT_TRANSLATED)) lines.push(`- ${code(c)}: ${why}.`);
  lines.push("");
  return lines;
}

function renderBands() {
  const lines = ["| Chỉ số | Khoá contracts | Giá trị | Nhãn | Token màu |", "|---|---|---|---|---|"];
  for (const band of contracts.STRESS_BANDS) {
    const b = STRESS_BAND_LABELS_VI[band];
    lines.push(`| Căng thẳng | ${code(band)} | ${b.range} | ${b.label} | ${code(`--color-stress-${band}`)} |`);
  }
  lines.push(`| Căng thẳng | ${code("activity")} | mẫu có x ≥ 0,30 hoặc trong hoạt động | ${STRESS_EXTRA_LABELS_VI.activity} | ${code("--color-activity")} |`);
  lines.push(`| Căng thẳng | ${code("unmeasured")} | không có mẫu nhịp tim | ${STRESS_EXTRA_LABELS_VI.unmeasured} | ${code("--color-unmeasured")} |`);
  for (const band of contracts.ENERGY_BANDS) {
    const b = ENERGY_BAND_LABELS_VI[band];
    lines.push(`| Năng lượng | ${code(band)} | ${b.range} | ${b.label} | ${code(`--color-energy-${band}`)} |`);
  }
  return lines;
}

function render(items, samples) {
  const supported = items.filter((i) => i.support === "supported").length;
  return [
    "# Từ điển tên chỉ số và quy ước định dạng",
    "",
    "Tệp này do `node docs/design/metric-dictionary.mjs` sinh ra từ `METRIC_CATALOG` của",
    "`@kinetiq/contracts` và bộ định dạng `apps/web/src/lib/format`; không sửa tay. Kiểm lệch:",
    "`node docs/design/metric-dictionary.mjs --check` (cần `pnpm build` trước).",
    "",
    `Danh mục có ${items.length} mã: ${supported} được hỗ trợ, ${items.length - supported} \`unsupported\`.`,
    "Cột **Ví dụ hiển thị** định dạng giá trị của fixture màn đầy đủ (`metricScreenFullFixtures`) và chi",
    "tiết hoạt động (`activityDetailFixtures`) bằng đúng hàm giao diện dùng; cột **So với nền** lấy",
    "`value − baseline.mean` của cùng fixture. Thiết kế biểu đồ: [`charts.md`](charts.md).",
    "",
    "## 1. Quy tắc chung",
    "",
    "- Tên trên giao diện là cột **Tên tiếng Việt** (`nameVi`); trợ lý (E8) đọc cùng danh mục.",
    "- Thiếu dữ liệu là `null`, hiện `—` hoặc câu trạng thái dưới đây; không bao giờ hiện `0` thay cho thiếu.",
    "- Đơn vị đứng sau số, cách một khoảng trắng; `%` viết liền. Trên ô chỉ số, đơn vị là phần tử riêng",
    "  `text-footnote text-text-muted` (design guidelines §2.2).",
    "- Tên có `(Garmin)` là số của Garmin, chỉ để đối chiếu; tên không có là số Kinetiq tự tính hoặc số đo",
    "  gốc của thiết bị.",
    "",
    "| `status` | Hiển thị |",
    "|---|---|",
    ...Object.entries(STATUS_LABELS_VI).map(([k, v]) => `| ${code(k)} | ${v} |`),
    "",
    "Trạng thái hiệu chỉnh: `Đang học cơ thể bạn (5/14 ngày)` (nền 14 ngày, Spec §2.2), `Tạm tính`,",
    "`Đang hiệu chỉnh (2/3 ngày)` (Năng lượng, Spec §17.1). Bộ chọn khoảng: " +
      contracts.TREND_RANGES.map((r) => code(`${r} ngày`)).join(", ") +
      ".",
    "",
    "## 2. Quy ước định dạng",
    "",
    ...renderFormatRules(),
    "",
    "Theo mục danh mục: `formatMetricValue`, `formatMetricRange`, `formatMetricDelta` của `@/lib/format`;",
    "`duration` đọc `unit` của mã (`phút`, riêng 12 mã thời lượng Căng thẳng là `giây`). Bản dịch nhãn chữ",
    "Garmin: `translateLabel` của `apps/web/src/lib/metrics/labels.ts`.",
    "",
    "## 3. Dải Căng thẳng và Năng lượng",
    "",
    ...renderBands(),
    "",
    "## 4. Danh mục theo màn",
    "",
    ...renderCatalog(items, samples),
    "## 5. Bản dịch nhãn chữ Garmin",
    "",
    "So khớp không phân biệt hoa thường (`follicular` = `FOLLICULAR`). Giá trị Garmin chưa có trong bảng",
    `hiện \`${LABEL_FALLBACK_VI}\` và ghi log phía máy chủ; không hiện chữ thô tiếng Anh.`,
    "",
    ...renderLabels(items),
  ].join("\n");
}

// ---------------------------------------------------------------------------------------------------
// Kiểm
// ---------------------------------------------------------------------------------------------------

function validate(items, samples) {
  const problems = [];
  const codes = new Set(items.map((i) => i.code));
  const byCode = new Map(items.map((i) => [i.code, i]));

  for (const item of items) {
    if (item.format === "label" && !LABELS_VI[item.code] && !LABELS_NOT_TRANSLATED[item.code]) {
      problems.push(`Mã nhãn ${item.code} chưa có bảng dịch trong LABELS_VI`);
    }
    if (item.format === "list" && !LIST_FIELDS[item.code]) problems.push(`Mã danh sách ${item.code} chưa có trong LIST_FIELDS`);
    if (item.format === "series" && !SERIES_CHARTS[item.code]) problems.push(`Mã chuỗi ${item.code} chưa có trong SERIES_CHARTS`);
    const scalar = item.support === "supported" && item.format !== "series" && item.format !== "list";
    if (scalar && !samples.has(item.code)) problems.push(`Mã ${item.code} không có giá trị ok trong fixture màn đầy đủ`);
  }
  for (const map of [LABELS_VI, LABELS_NOT_TRANSLATED, LIST_FIELDS, SERIES_CHARTS, UNSUPPORTED_OVERRIDES]) {
    for (const c of Object.keys(map)) if (!codes.has(c)) problems.push(`${c} có trong bảng thiết kế nhưng không còn trong METRIC_CATALOG`);
  }
  for (const c of Object.keys(UNSUPPORTED_OVERRIDES)) {
    if (byCode.get(c)?.support !== "unsupported") problems.push(`${c} không còn là unsupported`);
  }
  for (const [c, texts] of fixtureLabelTexts()) {
    for (const raw of texts) {
      if (translateLabel(c, raw) === LABEL_FALLBACK_VI) problems.push(`Nhãn ${c} = "${raw}" chưa có bản dịch`);
    }
  }
  const sameKeys = (a, b) => a.length === b.length && a.every((k) => b.includes(k));
  if (!sameKeys([...contracts.STRESS_BANDS], Object.keys(STRESS_BAND_LABELS_VI))) problems.push("STRESS_BAND_LABELS_VI lệch STRESS_BANDS");
  if (!sameKeys([...contracts.ENERGY_BANDS], Object.keys(ENERGY_BAND_LABELS_VI))) problems.push("ENERGY_BAND_LABELS_VI lệch ENERGY_BANDS");
  if (!sameKeys([...contracts.MetricStatusSchema.options], Object.keys(STATUS_LABELS_VI))) problems.push("STATUS_LABELS_VI lệch MetricStatus");
  const durationKeys = Object.keys(contracts.StressDurationsSchema.shape);
  if (!sameKeys(durationKeys, [...contracts.STRESS_BANDS, ...Object.keys(STRESS_EXTRA_LABELS_VI)])) {
    problems.push("STRESS_EXTRA_LABELS_VI lệch StressDurations");
  }
  const screens = new Set(items.map((i) => i.screen));
  for (const s of screens) if (!SCREEN_ORDER.includes(s)) problems.push(`Màn ${s} chưa có trong SCREEN_ORDER`);
  return problems;
}

function main() {
  const items = contracts.metricCatalogItems();
  const samples = sampleValues();
  const problems = validate(items, samples);
  const markdown = `${render(items, samples)}\n`;

  if (process.argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(outPath, "utf8");
    } catch {
      problems.push(`Chưa có ${outPath}`);
    }
    if (current && current !== markdown) {
      problems.push("metric-dictionary.md lệch với METRIC_CATALOG hoặc bộ định dạng; chạy lại script không có --check");
    }
    for (const p of problems) console.log(`LỆCH  ${p}`);
    console.log(problems.length === 0 ? `KHỚP  ${items.length} mã, bảng dịch và tệp sinh ra đều khớp.` : `${problems.length} chỗ lệch.`);
    if (problems.length > 0) process.exitCode = 1;
    return;
  }

  writeFileSync(outPath, markdown);
  console.log(`Đã ghi ${outPath} (${items.length} mã).`);
  for (const p of problems) console.log(`LỆCH  ${p}`);
  if (problems.length > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
