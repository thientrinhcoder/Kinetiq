// Lệnh `pnpm --filter @kinetiq/scoring sleep:demo [-- <đường dẫn JSON>]`: in nhu cầu ngủ, điểm Giấc ngủ,
// dải, chỉ số phụ và giờ nên đi ngủ cho dữ liệu mẫu. Mặc định đọc `src/scripts/fixtures/sleep-sample.json`.
// Thuần tính toán: không đọc DB, không gọi mạng.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { bedtime, formatHoursMinutes, scoreSleep, type PreviousNightNeed } from "../sleep.js";
import type { NightInput, ProfileInput } from "../types.js";

type ProfilePart = Pick<ProfileInput, "birthYear" | "sleepNeedBaseMin">;

interface SleepCase {
  id: string;
  title: string;
  date: string;
  profile?: ProfilePart;
  /** Nhiều hồ sơ cùng một đêm, in mỗi hồ sơ một dòng. */
  profiles?: ProfilePart[];
  strainYesterday: number | null;
  previousNights: PreviousNightNeed[];
  night: { sleepStart: string; sleepEnd: string; asleepMin: number; deep: number; rem: number; napMin: number } | null;
  previousNightTimes: { sleepStart: string; sleepEnd: string }[];
}

interface BedtimeCase {
  id: string;
  title: string;
  date: string;
  profile: ProfilePart;
  expectedStrainToday: number | null;
  previousNights: PreviousNightNeed[];
  napMin: number;
  alarm: string | null;
  recentWakes: string[];
}

interface Fixture {
  sleep: SleepCase[];
  bedtime: BedtimeCase[];
}

const DEFAULT_FIXTURE = fileURLToPath(new URL("../../src/scripts/fixtures/sleep-sample.json", import.meta.url));

const BAND_LABEL = { optimal: "Tối ưu", sufficient: "Đủ", insufficient: "Thiếu" } as const;

/** Số kiểu Việt Nam, dấu phẩy thập phân, tối đa `digits` chữ số sau dấu phẩy. */
const num = (v: number | null, digits = 1) =>
  v === null ? "—" : v.toLocaleString("vi-VN", { maximumFractionDigits: digits, useGrouping: false });
const vnDate = (d: string) => d.split("-").reverse().join("/");

function toNight(c: SleepCase): NightInput | null {
  if (!c.night) return null;
  const n = c.night;
  return {
    date: c.date,
    sleepStart: new Date(n.sleepStart),
    sleepEnd: new Date(n.sleepEnd),
    asleepMin: n.asleepMin,
    stageMin: { deep: n.deep, light: null, rem: n.rem, awake: null },
    awakeCount: null,
    hrvNightMs: null,
    restingHrBpm: null,
    respirationBrpm: null,
    spo2SleepAvgPct: null,
    napMin: n.napMin,
    vendorSleepScore: null,
  };
}

function printSleep(c: SleepCase, profile: ProfilePart): void {
  const r = scoreSleep({
    date: c.date,
    night: toNight(c),
    profile: { ...profile, sex: "male", hrMaxBpm: null, hrZoneFloorsBpm: null },
    strainYesterday: c.strainYesterday,
    previousNights: c.previousNights,
    previousNightTimes: c.previousNightTimes.map((t) => ({ sleepStart: new Date(t.sleepStart), sleepEnd: new Date(t.sleepEnd) })),
  });
  const p = r.needParts;
  console.log(
    `  hồ sơ: năm sinh ${profile.birthYear ?? "—"} · nền tự chỉnh ${profile.sleepNeedBaseMin ?? "—"}` +
      ` · Strain hôm qua ${num(c.strainYesterday)}`,
  );
  console.log(
    `  nhu cầu = ${num(p.baseMin)} + ${num(p.strainBonusMin)} (bù strain) + ${num(p.debtMin)} (bù nợ)` +
      ` − ${num(p.napDeductionMin)} (ngủ trưa) = ${num(r.needMin)} phút → ${formatHoursMinutes(r.needMin)}`,
  );
  const shown = r.value === null ? "—" : `${Math.round(r.value)}%`;
  console.log(
    `  ngủ thực ${c.night ? `${num(c.night.asleepMin)} phút` : "—"} · Giấc ngủ ${num(r.value, 2)} → ${shown}` +
      ` · dải ${r.band ? BAND_LABEL[r.band] : "—"} · cờ: ${r.flags.length > 0 ? r.flags.join(", ") : "(không)"}`,
  );
  const s = r.secondary;
  console.log(
    `  phụ: hiệu quả ${num(s.efficiencyPct)}% · độ đều ${num(s.consistency)} · ngủ phục hồi ${num(s.restorativePct)}%` +
      ` · nợ ngủ ${formatHoursMinutes(s.debtMin)} (${num(s.debtMin)} phút)`,
  );
}

function main(): void {
  const path = process.argv.slice(2).find((a) => a !== "--") ?? DEFAULT_FIXTURE;
  const fixture = JSON.parse(readFileSync(path, "utf8")) as Fixture;

  console.log("== Nhu cầu ngủ, điểm Giấc ngủ, chỉ số phụ (Spec §5.1–§5.3) ==");
  for (const c of fixture.sleep) {
    console.log(`[${c.id}] ${c.title} · ngày ${vnDate(c.date)}`);
    for (const profile of c.profiles ?? (c.profile ? [c.profile] : [])) printSleep(c, profile);
  }

  console.log("\n== Giờ nên đi ngủ (Spec §5.4) ==");
  for (const c of fixture.bedtime) {
    const t = bedtime({
      date: c.date,
      profile: c.profile,
      expectedStrainToday: c.expectedStrainToday,
      previousNights: c.previousNights,
      napMin: c.napMin,
      alarm: c.alarm,
      recentWakes: c.recentWakes.map((w) => new Date(w)),
    });
    console.log(`[${c.id}] ${c.title} · ngày ${vnDate(c.date)}`);
    console.log(
      `  báo thức ${c.alarm ?? "—"} · ${c.recentWakes.length} giờ dậy gần đây · Strain dự kiến ${num(c.expectedStrainToday)}` +
        ` → giờ nên đi ngủ ${t ?? "— (chưa có giờ dậy mục tiêu)"}`,
    );
  }
}

main();
