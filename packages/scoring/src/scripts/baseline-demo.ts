// Lệnh `pnpm --filter @kinetiq/scoring baseline:demo [-- <đường dẫn JSON>]`: in nền cá nhân (μ, σ, z,
// giai đoạn), kết quả kiểm tra hợp lệ, Φ và EWMA cho dữ liệu mẫu. Mặc định đọc
// `src/scripts/fixtures/baseline-sample.json`. Thuần tính toán: không đọc DB, không gọi mạng.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computeBaseline, zScore } from "../baseline.js";
import { ewmaSeries } from "../ewma.js";
import { normalCdf } from "../normal-cdf.js";
import { BASELINE } from "../params/v1.js";
import type { BaselineValue } from "../types.js";
import { validateDay, type DayValidationInput } from "../validate.js";

interface BaselineCase {
  id: string;
  title: string;
  date: string;
  metric: keyof typeof BASELINE.sigmaFloor;
  x: number;
  values: BaselineValue[];
}

interface Fixture {
  baselines: BaselineCase[];
  validations: { id: string; title: string; input: DayValidationInput }[];
  normalCdf: number[];
  ewma: { n: number; values: number[] };
}

const DEFAULT_FIXTURE = fileURLToPath(new URL("../../src/scripts/fixtures/baseline-sample.json", import.meta.url));

/** Số kiểu Việt Nam, dấu phẩy thập phân, tối đa `digits` chữ số sau dấu phẩy. */
const num = (v: number | null, digits = 4) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: digits, useGrouping: false });
const vnDate = (d: string) => d.split("-").reverse().join("/");

function main(): void {
  const path = process.argv.slice(2).find((a) => a !== "--") ?? DEFAULT_FIXTURE;
  const fixture = JSON.parse(readFileSync(path, "utf8")) as Fixture;

  console.log("== Nền cá nhân (Spec §2.2) ==");
  for (const c of fixture.baselines) {
    const floor = BASELINE.sigmaFloor[c.metric];
    const stats = computeBaseline(c.values, c.date, floor);
    console.log(`[${c.id}] ${c.title}`);
    console.log(
      `  ngày ${vnDate(c.date)} · ${c.metric} · n = ${stats.n}/${BASELINE.fullMinDays} · giai đoạn ${stats.stage}` +
        ` · μ = ${num(stats.mu)} · σ = ${num(stats.sigma)} (sàn ${num(floor)}` +
        `${stats.stage === "provisional" ? ` × ${num(BASELINE.provisionalFloorMultiplier)}` : ""})` +
        ` · z(${num(c.x)}) = ${num(zScore(c.x, stats))}`,
    );
  }

  console.log("\n== Kiểm tra hợp lệ (Spec §3.1) ==");
  for (const v of fixture.validations) {
    const r = validateDay(v.input);
    console.log(`[${v.id}] ${v.title}`);
    console.log(
      `  giấc ngủ chính hợp lệ: ${r.mainSleepValid ? "có" : "không"} · tính được Hồi phục: ${r.recoveryComputable ? "có" : "không"}` +
        ` · HRV ${num(r.hrvNightMs)} ms · nhịp nghỉ ${num(r.restingHrBpm)} · nhịp thở ${num(r.respirationBrpm)}`,
    );
    console.log(
      `  vào nền: lnHrv ${num(r.baseline.lnHrv)} · nhịp nghỉ ${num(r.baseline.restingHr)} · nhịp thở ${num(r.baseline.respiration)}` +
        ` · cờ: ${r.flags.length > 0 ? r.flags.join(", ") : "(không)"}`,
    );
  }

  console.log("\n== Φ(z) (Spec §2.4, A&S 26.2.17) ==");
  console.log("  " + fixture.normalCdf.map((z) => `Φ(${num(z)}) = ${num(normalCdf(z), 7)}`).join(" · "));

  console.log(`\n== EWMA_${fixture.ewma.n} (Spec §2.3) ==`);
  const series = ewmaSeries(fixture.ewma.values, fixture.ewma.n);
  console.log("  x:    " + fixture.ewma.values.map((x) => num(x)).join(" · "));
  console.log("  EWMA: " + series.map((x) => num(x)).join(" · "));
}

main();
