// Lệnh `pnpm --filter @kinetiq/scoring strain:demo [-- <đường dẫn JSON>]`: in HRmax, TRIMP, Strain ngày và
// từng buổi, tải cơ bắp, độ phủ đeo và cờ cho dữ liệu mẫu. Mặc định đọc
// `src/scripts/fixtures/strain-sample.json`. Mẫu nhịp tim khai báo theo đoạn đều, dựng 1 phút/mẫu.
// Thuần tính toán: không đọc DB, không gọi mạng.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computeDayStrain, resolveHrMax, strainFromTrimp } from "../strain.js";
import type { ActivityInput, HrSample, ProfileInput, StrengthSet } from "../types.js";

interface Segment {
  from: string;
  minutes: number;
  bpm: number;
}

interface FixtureActivity {
  id: string;
  type: string;
  start: string;
  durationSec: number;
  hrZoneSec?: [number, number, number, number, number];
  strengthSets?: StrengthSet[];
}

interface StrainCase {
  id: string;
  title: string;
  date: string;
  window: { start: string; end: string };
  segments: Segment[];
  activities: FixtureActivity[];
}

interface Fixture {
  profile: ProfileInput;
  hrRestBpm: number | null;
  maxHr28dBpm: number | null;
  bodyWeightKg: number | null;
  cases: StrainCase[];
}

const DEFAULT_FIXTURE = fileURLToPath(new URL("../../src/scripts/fixtures/strain-sample.json", import.meta.url));

/** Số kiểu Việt Nam, dấu phẩy thập phân. */
const num = (v: number | null, digits = 2) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: digits, useGrouping: false });
/** Strain hiển thị một chữ số sau dấu phẩy (Spec §2.5). */
const s1 = (v: number) =>
  v.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const vnDate = (d: string) => d.split("-").reverse().join("/");
const pct = (v: number) => `${num(v * 100, 1)}%`;

function expand(segments: readonly Segment[]): HrSample[] {
  return segments.flatMap((s) => {
    const t0 = new Date(s.from).getTime();
    return Array.from({ length: s.minutes }, (_, i) => ({ ts: new Date(t0 + i * 60_000), bpm: s.bpm }));
  });
}

const toActivity = (a: FixtureActivity): ActivityInput => ({
  id: a.id,
  type: a.type,
  start: new Date(a.start),
  durationSec: a.durationSec,
  avgHrBpm: null,
  hrZoneSec: a.hrZoneSec ?? null,
  strengthSets: a.strengthSets ?? [],
});

function main(): void {
  const path = process.argv.slice(2).find((a) => a !== "--") ?? DEFAULT_FIXTURE;
  const fx = JSON.parse(readFileSync(path, "utf8")) as Fixture;

  console.log("== Strain (Spec §6.1–§6.4) ==");
  console.log(
    `Hồ sơ: ${fx.profile.sex} · năm sinh ${fx.profile.birthYear ?? "—"} · HRmax hồ sơ ${num(fx.profile.hrMaxBpm)}` +
      ` · HRrest (μ nền) ${num(fx.hrRestBpm)} · nhịp cao nhất 28 ngày ${num(fx.maxHr28dBpm)} · cân nặng ${num(fx.bodyWeightKg)} kg`,
  );

  for (const c of fx.cases) {
    const samples = expand(c.segments);
    const r = computeDayStrain({
      day: {
        date: c.date,
        window: { start: new Date(c.window.start), end: new Date(c.window.end) },
        samples,
        activities: c.activities.map(toActivity),
      },
      profile: fx.profile,
      hrRestBpm: fx.hrRestBpm,
      maxHr28dBpm: fx.maxHr28dBpm,
      bodyWeightKg: fx.bodyWeightKg,
    });
    const hrMax = resolveHrMax({ profile: fx.profile, date: c.date, maxHr28dBpm: fx.maxHr28dBpm });
    console.log(`\n[${c.id}] ${c.title}`);
    console.log(
      `  ngày ${vnDate(c.date)} · ${samples.length} mẫu · HRmax ${num(hrMax.bpm, 1)} (${hrMax.source ?? "không có"})` +
        ` · độ phủ đeo ${pct(r.wearCoverage)}`,
    );
    console.log(
      `  Strain ngày ${s1(r.value)} (${num(r.value, 3)}) · TRIMP ${num(r.trimp)} · tải cơ bắp ${num(r.muscularLoadKg, 0)} kg` +
        ` · cờ: ${r.flags.length > 0 ? r.flags.join(", ") : "(không)"}`,
    );
    for (const a of r.activities) {
      console.log(
        `    buổi ${a.activityId}: Strain ${s1(a.strain)} (${num(a.strain, 3)}) · TRIMP ${num(a.trimp)}` +
          ` · tải cơ bắp ${num(a.muscularLoadKg, 0)} kg`,
      );
    }
  }

  console.log("\n== Thang 0–21 theo TRIMP (Spec §6.3, đơn điệu không giảm) ==");
  console.log("  " + [0, 15, 50, 112, 250, 600, 2000].map((t) => `${num(t)} → ${s1(strainFromTrimp(t))}`).join(" · "));
}

main();
