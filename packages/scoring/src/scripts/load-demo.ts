// Lệnh `pnpm --filter @kinetiq/scoring load:demo [-- <đường dẫn JSON>]`: in tải 7/28 ngày, nhãn ACWR,
// Strain mục tiêu và vùng nhịp tim cho dữ liệu mẫu. Mặc định đọc `src/scripts/fixtures/load-sample.json`.
// Thuần tính toán: không đọc DB, không gọi mạng.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { hrZones, type HrZonesInput } from "../hr-zones.js";
import { computeLoad, loadBand } from "../load.js";
import { targetStrain, type TargetStrainInput } from "../target-strain.js";
import type { LoadBand } from "../types.js";

interface Fixture {
  loads: { id: string; title: string; trimpByDay: number[] }[];
  acwrBands: number[];
  targets: { id: string; title: string; input: TargetStrainInput }[];
  zones: { id: string; title: string; input: HrZonesInput }[];
}

const DEFAULT_FIXTURE = fileURLToPath(new URL("../../src/scripts/fixtures/load-sample.json", import.meta.url));

const BAND_LABEL: Record<LoadBand, string> = {
  decreasing: "Tải đang giảm",
  optimal: "Tối ưu",
  high: "Cao",
  too_fast: "Tăng quá nhanh",
};

/** Số kiểu Việt Nam, dấu phẩy thập phân, tối đa `digits` chữ số sau dấu phẩy. */
const num = (v: number | null, digits = 4) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: digits, useGrouping: false });

function main(): void {
  const path = process.argv.slice(2).find((a) => a !== "--") ?? DEFAULT_FIXTURE;
  const fixture = JSON.parse(readFileSync(path, "utf8")) as Fixture;

  console.log("== Tải 7/28 ngày (Spec §7) ==");
  for (const c of fixture.loads) {
    const r = computeLoad(c.trimpByDay);
    console.log(`[${c.id}] ${c.title}`);
    if (r === null) {
      console.log("  chưa có dữ liệu tải");
      continue;
    }
    console.log(
      `  ${c.trimpByDay.length} ngày · cấp tính ${num(r.acute)} · mãn tính ${num(r.chronic)} · ACWR ${num(r.acwr)}` +
        ` · chênh 7/28 ${num(r.diffPct, 2)}% · ${BAND_LABEL[r.band]} (${r.band}) · độ đơn điệu ${num(r.monotony)}`,
    );
  }

  console.log("\n== Nhãn ACWR (Spec §7, biên duyệt 11/12/2026) ==");
  console.log("  " + fixture.acwrBands.map((a) => `${num(a)} → ${BAND_LABEL[loadBand(a)]}`).join(" · "));

  console.log("\n== Strain mục tiêu (Spec §6.5) ==");
  for (const t of fixture.targets) {
    const r = targetStrain(t.input);
    console.log(`[${t.id}] ${t.title}`);
    console.log(
      r === null
        ? "  không có Strain mục tiêu (chưa có Hồi phục)"
        : `  tâm ${num(r.center, 1)} · khoảng ${num(r.range.min, 1)}–${num(r.range.max, 1)} · trần ${num(r.cap, 1)}`,
    );
  }

  console.log("\n== Vùng nhịp tim (Spec §8) ==");
  for (const z of fixture.zones) {
    const r = hrZones(z.input);
    console.log(`[${z.id}] ${z.title}`);
    console.log(
      r === null
        ? "  chưa đủ dữ liệu để tính vùng"
        : `  nguồn ${r.source} · ` + r.zones.map((x) => `vùng ${x.zone}: ${x.fromBpm}–${x.toBpm}`).join(" · "),
    );
  }
}

main();
