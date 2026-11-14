// Quét JSON thô dưới data/spike/<tài-khoản>/ và sinh bảng "trường nào có dữ liệu" theo tài khoản.
//
//   pnpm spike:matrix
//
// Đầu ra: plans/261114-1052-family-health-tracker/reports/garmin-field-matrix.generated.md
// Tệp sinh ra chỉ chứa TÊN đường dẫn trường và số lần có giá trị, không chứa giá trị sức khoẻ nào,
// nên được phép commit. Mẫu tìm kiếm bên dưới là từ khoá để dò, không phải khẳng định tên trường:
// người đọc phải xác nhận đường dẫn khớp trước khi ghi vào garmin-field-matrix.md.

import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const DATA_ROOT = path.resolve(import.meta.dirname, "../../data/spike");
const OUT_FILE = path.resolve(
  import.meta.dirname,
  "../../plans/261114-1052-family-health-tracker/reports/garmin-field-matrix.generated.md",
);

// ---------- quét ----------

interface PathStat {
  present: number; // số lần xuất hiện với giá trị khác null/""
  seen: number; // số lần xuất hiện (kể cả null)
}
/** endpoint → đường dẫn trường → thống kê */
type AccountInventory = Map<string, Map<string, PathStat>>;

function walk(value: unknown, prefix: string, sink: Map<string, PathStat>) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, `${prefix}[]`, sink);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) walk(v, prefix ? `${prefix}.${k}` : k, sink);
    return;
  }
  const s = sink.get(prefix) ?? { present: 0, seen: 0 };
  s.seen += 1;
  if (value !== null && value !== "") s.present += 1;
  sink.set(prefix, s);
}

function scanAccount(accountDir: string): AccountInventory {
  const inv: AccountInventory = new Map();
  for (const endpoint of readdirSync(accountDir)) {
    const dir = path.join(accountDir, endpoint);
    // Bỏ qua tệp nhật ký (_*), thư mục thử lịch sử và tệp FIT nhị phân.
    if (endpoint.startsWith("_") || endpoint === "history" || !statSync(dir).isDirectory()) continue;
    const sink = new Map<string, PathStat>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      walk(JSON.parse(readFileSync(path.join(dir, file), "utf8")), "", sink);
    }
    inv.set(endpoint, sink);
  }
  return inv;
}

// ---------- danh mục mục 4.6 (chỉ các trường nguồn G) ----------

interface CatalogField {
  group: string;
  name: string;
  pattern: RegExp; // dò trên "endpoint:đường.dẫn"
  required?: boolean; // một trong bốn đầu vào bắt buộc của điểm số
}

const CATALOG: CatalogField[] = [
  { group: "Giấc ngủ", name: "Giờ ngủ, giờ dậy", pattern: /^sleep.*:.*sleep(start|end)/i },
  { group: "Giấc ngủ", name: "Tổng thời gian ngủ", pattern: /^sleep.*:.*sleeptimeseconds/i },
  { group: "Giấc ngủ", name: "Giai đoạn nông/sâu/REM/thức", pattern: /^sleep.*:.*(deep|light|rem|awake)sleep/i, required: true },
  { group: "Giấc ngủ", name: "Số lần thức", pattern: /^sleep.*:.*awakecount/i },
  { group: "Giấc ngủ", name: "Độ trằn trọc", pattern: /^sleep.*:.*restless/i },
  { group: "Giấc ngủ", name: "Ngủ trưa", pattern: /^sleep.*:.*nap/i },
  { group: "Giấc ngủ", name: "Sleep Score", pattern: /^sleep.*:.*score/i },
  { group: "Giấc ngủ", name: "Nhịp thở khi ngủ", pattern: /^sleep.*:.*respiration/i },
  { group: "Giấc ngủ", name: "SpO2", pattern: /:.*(spo2|pulseox)/i },
  { group: "Giấc ngủ", name: "Nhịp tim khi ngủ", pattern: /^sleep.*:.*heartrate/i },
  { group: "Giấc ngủ", name: "Thay đổi nhiệt độ da", pattern: /:.*(skintemp|temperature)/i },
  { group: "Hồi phục", name: "HRV đêm", pattern: /^(hrv|sleep).*:.*(hrv|lastnight).*(avg|average|value)/i, required: true },
  { group: "Hồi phục", name: "HRV nền 7 ngày", pattern: /^hrv.*:.*(weekly|baseline)/i },
  { group: "Hồi phục", name: "HRV Status", pattern: /^hrv.*:.*status/i },
  { group: "Hồi phục", name: "Nhịp tim nghỉ", pattern: /:.*restingheartrate/i, required: true },
  { group: "Hồi phục", name: "Body Battery", pattern: /:.*(bodybattery|charged|drained)/i },
  { group: "Hồi phục", name: "Training Readiness", pattern: /:.*readiness/i },
  { group: "Hồi phục", name: "Thời gian hồi phục", pattern: /:.*recoverytime/i },
  { group: "Strain, tải", name: "Nhịp tim trong ngày (chuỗi mẫu)", pattern: /^heart-rate-daily:.*heartratevalues/i, required: true },
  { group: "Strain, tải", name: "Thời gian theo vùng nhịp tim", pattern: /:.*(timeinzone|hrtimeinzone|zone_?\d)/i, required: true },
  { group: "Strain, tải", name: "Phút vận động cường độ", pattern: /:.*intensity(minutes)?/i },
  { group: "Strain, tải", name: "Tải cấp tính", pattern: /:.*(acuteload|acwr|trainingload)/i },
  { group: "Strain, tải", name: "Training Status", pattern: /:.*trainingstatus/i },
  { group: "Strain, tải", name: "Tải hiếu khí/kỵ khí", pattern: /:.*(loadfocus|aerobiclow|aerobichigh|anaerobicload)/i },
  { group: "Hoạt động", name: "Loại, thời lượng, quãng đường", pattern: /^activit.*:.*(activitytype|duration|distance)/i },
  { group: "Hoạt động", name: "Tốc độ", pattern: /^activit.*:.*speed/i },
  { group: "Hoạt động", name: "Nhịp tim hoạt động", pattern: /^activit.*:.*(averagehr|maxhr|heartrate)/i },
  { group: "Hoạt động", name: "Công suất", pattern: /^activit.*:.*power/i },
  { group: "Hoạt động", name: "Guồng chân", pattern: /^activit.*:.*cadence/i },
  { group: "Hoạt động", name: "Độ cao", pattern: /^activit.*:.*elevation/i },
  { group: "Hoạt động", name: "Lap", pattern: /^activit.*:.*lap/i },
  { group: "Hoạt động", name: "Đường GPS", pattern: /^activit.*:.*(latitude|polyline|geo)/i },
  { group: "Hoạt động", name: "Training Effect", pattern: /^activit.*:.*trainingeffect/i },
  { group: "Hoạt động", name: "Calo hoạt động", pattern: /^activit.*:.*calories/i },
  { group: "Hoạt động", name: "Bài tập sức mạnh (hiệp, lần, tạ)", pattern: /^activit.*:.*(exerciseset|repetition|weight|sets)/i },
  { group: "Stress", name: "Stress cả ngày", pattern: /:.*stress/i },
  { group: "Thể lực", name: "VO2 max", pattern: /:.*(vo2|maxmet)/i },
  { group: "Thể lực", name: "Tuổi thể lực", pattern: /:.*fitnessage/i },
  { group: "Thể lực", name: "Endurance Score", pattern: /:.*endurance/i },
  { group: "Thể lực", name: "Hill Score", pattern: /:.*hillscore/i },
  { group: "Thể lực", name: "Ngưỡng lactate", pattern: /:.*lactate/i },
  { group: "Thể lực", name: "Dự đoán thành tích", pattern: /:.*race(predict|time)/i },
  { group: "Thể lực", name: "Thích nghi nhiệt, độ cao", pattern: /:.*(acclimation|heatacc|altitudeacc)/i },
  { group: "Sinh hoạt", name: "Bước chân", pattern: /:.*steps/i },
  { group: "Sinh hoạt", name: "Tầng leo", pattern: /:.*floors/i },
  { group: "Sinh hoạt", name: "Calo hoạt động và nghỉ", pattern: /^daily.*:.*(active|bmr|total)kilocalories/i },
  { group: "Sinh hoạt", name: "Thời gian ít vận động", pattern: /:.*sedentary/i },
  { group: "Cơ thể", name: "Cân nặng, mỡ, cơ, nước, BMI", pattern: /^weight:.*(weight|bodyfat|muscle|bodywater|bmi)/i },
  { group: "Dinh dưỡng", name: "Lượng nước", pattern: /^daily-hydration:/i },
  { group: "Dinh dưỡng", name: "Bữa ăn, calo (Garmin nutrition)", pattern: /^food-logs:/i },
  { group: "Sức khoẻ phụ nữ", name: "Chu kỳ, giai đoạn", pattern: /^menstrual/i },
  { group: "Thiết bị", name: "Mẫu thiết bị, thời gian đeo", pattern: /:.*(devicename|productname|wear|includeswellness)/i },
];

// ---------- dựng bảng ----------

interface Match {
  key: string; // endpoint:đường.dẫn
  stat: PathStat;
}

function matches(inv: AccountInventory, pattern: RegExp): Match[] {
  const out: Match[] = [];
  for (const [endpoint, paths] of inv) {
    for (const [p, stat] of paths) {
      const key = `${endpoint}:${p}`;
      if (pattern.test(key)) out.push({ key, stat });
    }
  }
  return out.sort((a, b) => b.stat.present - a.stat.present || a.key.localeCompare(b.key));
}

function cell(inv: AccountInventory, field: CatalogField): string {
  const found = matches(inv, field.pattern);
  const withData = found.filter((m) => m.stat.present > 0);
  if (withData.length > 0) {
    const top = withData
      .slice(0, 3)
      .map((m) => `\`${m.key}\` ${m.stat.present}/${m.stat.seen}`)
      .join("<br>");
    return `Có<br>${top}`;
  }
  if (found.length > 0) return `Trường có nhưng rỗng<br>\`${found[0].key}\``;
  return "Không thấy";
}

function main() {
  if (!existsSync(DATA_ROOT)) {
    console.error(`Chưa có ${path.relative(process.cwd(), DATA_ROOT)}. Chạy pull trước.`);
    process.exit(1);
  }
  const accounts = readdirSync(DATA_ROOT).filter((d) => statSync(path.join(DATA_ROOT, d)).isDirectory()).sort();
  if (accounts.length === 0) {
    console.error("Chưa có dữ liệu tài khoản nào dưới data/spike/.");
    process.exit(1);
  }
  const inventories = new Map(accounts.map((d) => [d, scanAccount(path.join(DATA_ROOT, d))]));

  const lines: string[] = [];
  lines.push("# Bảng trường Garmin theo tài khoản (tự sinh)");
  lines.push("");
  lines.push(`Sinh bởi \`tools/garmin-spike/field-matrix.ts\` lúc ${new Date().toISOString()}.`);
  lines.push("Chỉ chứa tên trường và số lần có giá trị (có/xuất hiện), không chứa giá trị đo.");
  lines.push("Mẫu dò là từ khoá; xác nhận đường dẫn đúng nghĩa trước khi chép sang `garmin-field-matrix.md`.");
  lines.push("");

  lines.push("## Bốn đầu vào bắt buộc của điểm số");
  lines.push("");
  lines.push(`| Đầu vào | ${accounts.join(" | ")} |`);
  lines.push(`|---|${accounts.map(() => "---").join("|")}|`);
  for (const f of CATALOG.filter((c) => c.required)) {
    lines.push(`| ${f.name} | ${accounts.map((d) => cell(inventories.get(d)!, f)).join(" | ")} |`);
  }
  lines.push("");
  lines.push("Nhịp tim trong ngày và thời gian theo vùng là hai cách thay thế nhau: chỉ cần một trong hai.");
  lines.push("");

  lines.push("## Đối chiếu mục 4.6 (trường nguồn G)");
  lines.push("");
  lines.push(`| Nhóm | Trường | ${accounts.join(" | ")} |`);
  lines.push(`|---|---|${accounts.map(() => "---").join("|")}|`);
  for (const f of CATALOG) {
    lines.push(`| ${f.group} | ${f.name} | ${accounts.map((d) => cell(inventories.get(d)!, f)).join(" | ")} |`);
  }
  lines.push("");

  lines.push("## Phụ lục: mọi đường dẫn trường theo endpoint");
  lines.push("");
  const endpoints = [...new Set(accounts.flatMap((d) => [...inventories.get(d)!.keys()]))].sort();
  for (const ep of endpoints) {
    const allPaths = [...new Set(accounts.flatMap((d) => [...(inventories.get(d)!.get(ep)?.keys() ?? [])]))].sort();
    lines.push(`### ${ep} (${allPaths.length} trường)`);
    lines.push("");
    lines.push(`| Đường dẫn | ${accounts.join(" | ")} |`);
    lines.push(`|---|${accounts.map(() => "---").join("|")}|`);
    for (const p of allPaths) {
      const cells = accounts.map((d) => {
        const s = inventories.get(d)!.get(ep)?.get(p);
        return s ? `${s.present}/${s.seen}` : "–";
      });
      lines.push(`| \`${p}\` | ${cells.join(" | ")} |`);
    }
    lines.push("");
  }

  mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, `${lines.join("\n")}\n`);
  console.log(`Đã ghi ${path.relative(process.cwd(), OUT_FILE)} (${accounts.length} tài khoản, ${endpoints.length} endpoint).`);
}

main();
