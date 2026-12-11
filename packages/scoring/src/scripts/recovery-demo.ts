// Lệnh `pnpm --filter @kinetiq/scoring recovery:demo [-- <đường dẫn JSON>]`: in điểm Hồi phục (z từng thành
// phần, Z, điểm thực, số hiển thị, dải, trần, cờ) cho dữ liệu mẫu. Mặc định đọc
// `src/scripts/fixtures/recovery-sample.json`. Thuần tính toán: không đọc DB, không gọi mạng.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { calibrationStage } from "../baseline.js";
import { computeRecovery, illnessSignsForDay, type RecoveryBaselines } from "../recovery.js";
import type { BaselineStats } from "../types.js";
import { validateDay, type DayValidationInput } from "../validate.js";

type BaselineFixture = Pick<BaselineStats, "n" | "mu" | "sigma">;

interface RecoveryCase {
  id: string;
  title: string;
  device?: string;
  night: DayValidationInput;
  sleepPct: number | null;
  journalSick?: boolean;
  baselines: Record<keyof RecoveryBaselines, BaselineFixture>;
}

const DEFAULT_FIXTURE = fileURLToPath(new URL("../../src/scripts/fixtures/recovery-sample.json", import.meta.url));

const BAND_LABEL = { green: "xanh", yellow: "vàng", red: "đỏ" } as const;

/** Số kiểu Việt Nam, dấu phẩy thập phân, tối đa `digits` chữ số sau dấu phẩy. */
const num = (v: number | null, digits = 3) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: digits, useGrouping: false });

const stats = (b: BaselineFixture): BaselineStats => ({ ...b, stage: calibrationStage(b.n) });

function main(): void {
  const path = process.argv.slice(2).find((a) => a !== "--") ?? DEFAULT_FIXTURE;
  const cases = (JSON.parse(readFileSync(path, "utf8")) as { cases: RecoveryCase[] }).cases;

  console.log("== Hồi phục (Spec §4, test vector §13) ==");
  for (const c of cases) {
    const baselines: RecoveryBaselines = {
      lnHrv: stats(c.baselines.lnHrv),
      restingHr: stats(c.baselines.restingHr),
      respiration: stats(c.baselines.respiration),
    };
    const day = validateDay(c.night);
    const r = computeRecovery({ day, baselines, sleepPct: c.sleepPct, journalSick: c.journalSick ?? false });

    console.log(`[${c.id}] ${c.title}${c.device ? ` · thiết bị ${c.device}` : ""}`);
    for (const p of r.components) {
      console.log(
        `  ${p.key.padEnd(12)} giá trị ${num(p.value)} ${p.unit} · nền ${num(p.baseline)} · z ${num(p.z)}` +
          ` · w ${num(p.weight, 2)} · đóng góp ${num(p.contribution)}`,
      );
    }
    const signs = illnessSignsForDay(day, baselines);
    const shown = r.value === null ? "không có điểm" : `${Math.round(r.value)}%, dải ${BAND_LABEL[r.band!]}`;
    console.log(
      `  Z = ${num(r.z)} · Hồi phục = ${num(r.value, 2)} → ${shown} · giai đoạn ${r.stage}` +
        ` · trần ${num(r.cap)} · dấu hiệu sắp ốm: ${signs.length > 0 ? signs.join(", ") : "(không)"}`,
    );
    console.log(`  cờ: ${r.flags.length > 0 ? r.flags.join(", ") : "(không)"}`);
  }
}

main();
