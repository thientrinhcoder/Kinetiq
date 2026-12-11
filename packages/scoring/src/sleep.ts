// Giấc ngủ (Spec §5): điểm là hiệu suất ngủ = ngủ thực / nhu cầu ngủ; chỉ số phụ hiển thị kèm, không cộng
// vào điểm.
//
//   Nhu cầu    = Nền + Bù strain + Bù nợ ngủ − Trừ ngủ trưa                       (phút, §5.1)
//   Nền        = `sleepNeedBaseMin` nếu người dùng tự chỉnh, không thì theo tuổi: ≤ 17 tuổi 510,
//                18–64 tuổi 450, ≥ 65 tuổi 420; thiếu tuổi thì 450 kèm cờ `default_profile_used`
//   Bù strain  = 4 × max(0, Strain hôm qua − 10), tối đa 44
//   Nợ ngủ     = 0,5·t₁ + 0,3·t₂ + 0,2·t₃, tᵢ = max(0, nhu cầu − ngủ thực) của đêm thứ i trước đó
//   Bù nợ ngủ  = min(Nợ ngủ, 60)
//   Trừ ngủ trưa = min(phút ngủ trưa trong ngày sinh lý trước đêm, 90)
//   Giấc ngủ % = min(100, ngủ thực / Nhu cầu × 100), dải xếp trên số đã làm tròn (§2.5, §5.2)
//   Giờ nên đi ngủ = Giờ dậy mục tiêu − Nhu cầu tối nay − 15 phút                  (§5.4)
//
// Hàm thuần: Strain hôm qua, Strain dự kiến hôm nay và dữ liệu các đêm trước do lớp gọi truyền vào.
import { median } from "./baseline.js";
import { SLEEP } from "./params/v1.js";
import type { LocalDate, NightInput, ProfileInput, ScoreComponent, ScoreFlag, SleepResult } from "./types.js";

const MINUTES_PER_DAY = 1440;
const MS_PER_MINUTE = 60_000;
/** `Asia/Ho_Chi_Minh` lệch UTC +7 giờ, không có giờ mùa hè. */
const VN_OFFSET_MIN = 7 * 60;

/** Một đêm trước đó để tính nợ ngủ; `asleepMin` null là đêm không có dữ liệu (t = 0, không phạt). */
export interface PreviousNightNeed {
  needMin: number;
  asleepMin: number | null;
}

export interface SleepNeedInput {
  /** Ngày D của đêm (ngày thức dậy), để tính tuổi. */
  date: LocalDate;
  profile: Pick<ProfileInput, "birthYear" | "sleepNeedBaseMin">;
  /** Strain ngày sinh lý trước đêm (Strain hôm qua với điểm ngày D, Strain dự kiến hôm nay với giờ đi ngủ). */
  strainYesterday: number | null;
  /** Đêm gần nhất trước đó đứng đầu; chỉ dùng 3 đêm đầu. */
  previousNights: readonly PreviousNightNeed[];
  /** Tổng phút ngủ trưa trong ngày sinh lý trước đêm. */
  napMin: number;
}

export interface SleepNeed {
  needMin: number;
  parts: SleepResult["needParts"];
  /** Nợ ngủ chưa áp trần 60 phút, hiển thị ở chỉ số phụ. */
  rawDebtMin: number;
  flags: ScoreFlag[];
}

const finiteOr = (v: number | null | undefined, fallback: number) =>
  v !== null && v !== undefined && Number.isFinite(v) ? v : fallback;

/** Nền nhu cầu ngủ theo tuổi tại năm của ngày D. */
function baseNeed(date: LocalDate, profile: SleepNeedInput["profile"]): { baseMin: number; defaulted: boolean } {
  const custom = profile.sleepNeedBaseMin;
  if (custom !== null && Number.isFinite(custom)) {
    const { min, max } = SLEEP.baseNeedRange;
    return { baseMin: Math.min(max, Math.max(min, custom)), defaulted: false };
  }
  const year = Number(date.slice(0, 4));
  if (profile.birthYear === null || !Number.isFinite(profile.birthYear) || !Number.isFinite(year)) {
    return { baseMin: SLEEP.baseNeedMinutes.adult, defaulted: true };
  }
  const age = year - profile.birthYear;
  if (age <= SLEEP.ageBands.teenMax) return { baseMin: SLEEP.baseNeedMinutes.teen, defaulted: false };
  if (age <= SLEEP.ageBands.adultMax) return { baseMin: SLEEP.baseNeedMinutes.adult, defaulted: false };
  return { baseMin: SLEEP.baseNeedMinutes.senior, defaulted: false };
}

/** Bù strain = 4 × max(0, Strain − 10), tối đa 44 phút; thiếu Strain thì 0. */
function strainBonus(strain: number | null): number {
  const { perPointAbove, threshold, max } = SLEEP.strainBonus;
  return Math.min(max, perPointAbove * Math.max(0, finiteOr(strain, 0) - threshold));
}

/** Nợ ngủ có trọng số của 3 đêm trước, chưa áp trần. */
function weightedDebt(nights: readonly PreviousNightNeed[]): number {
  return SLEEP.sleepDebt.weights.reduce((sum, w, i) => {
    const n = nights[i];
    if (!n || n.asleepMin === null || !Number.isFinite(n.asleepMin) || !Number.isFinite(n.needMin)) return sum;
    return sum + w * Math.max(0, n.needMin - n.asleepMin);
  }, 0);
}

/** Nhu cầu ngủ của một đêm (§5.1), kèm phần cấu thành cho "Vì sao". */
export function sleepNeed(input: SleepNeedInput): SleepNeed {
  const { baseMin, defaulted } = baseNeed(input.date, input.profile);
  const strainBonusMin = strainBonus(input.strainYesterday);
  const rawDebtMin = weightedDebt(input.previousNights);
  const debtMin = Math.min(rawDebtMin, SLEEP.sleepDebt.max);
  const napDeductionMin = Math.min(Math.max(0, finiteOr(input.napMin, 0)), SLEEP.napDeductionMax);
  return {
    needMin: baseMin + strainBonusMin + debtMin - napDeductionMin,
    parts: { baseMin, strainBonusMin, debtMin, napDeductionMin },
    rawDebtMin,
    flags: defaulted ? ["default_profile_used"] : [],
  };
}

/** Dải Giấc ngủ (§5.2) xếp trên số đã làm tròn hiển thị (§2.5). */
export function sleepBand(value: number): NonNullable<SleepResult["band"]> {
  const shown = Math.round(value);
  if (shown >= SLEEP.bands.optimalMin) return "optimal";
  if (shown >= SLEEP.bands.sufficientMin) return "sufficient";
  return "insufficient";
}

/** Phút trong ngày giờ Việt Nam (0–1439,99…) của một thời điểm. */
export function vnMinuteOfDay(t: Date): number {
  const m = (t.getTime() / MS_PER_MINUTE + VN_OFFSET_MIN) % MINUTES_PER_DAY;
  return m < 0 ? m + MINUTES_PER_DAY : m;
}

/**
 * Trung bình vòng tròn của các giờ trong ngày (phút 0–1439): θ = phút / 1440 × 2π, lấy
 * atan2(Σsin θ, Σcos θ), nên 23:50 và 00:10 cho 00:00. Trả phút trong [0, 1440); `null` khi dãy rỗng
 * hoặc các giờ triệt tiêu nhau (không có hướng trung bình).
 */
export function circularMeanMinutes(minutes: readonly number[]): number | null {
  let s = 0;
  let c = 0;
  for (const m of minutes) {
    if (!Number.isFinite(m)) continue;
    const theta = (m / MINUTES_PER_DAY) * 2 * Math.PI;
    s += Math.sin(theta);
    c += Math.cos(theta);
  }
  if (Math.hypot(s, c) < 1e-9) return null;
  const mean = (Math.atan2(s, c) / (2 * Math.PI)) * MINUTES_PER_DAY;
  return mean < 0 ? mean + MINUTES_PER_DAY : mean;
}

/** Lệch ngắn nhất (phút, 0–720) giữa hai giờ trong ngày. */
function circularDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % MINUTES_PER_DAY;
  return Math.min(d, MINUTES_PER_DAY - d);
}

/** Giờ ngủ, giờ dậy của một đêm trước, cho độ đều. */
export interface NightTimes {
  sleepStart: Date;
  sleepEnd: Date;
}

/**
 * Độ đều (§5.3) = clamp(100 − (|Δngủ| + |Δdậy|) / 2 × 100 / 90, 0, 100); Δ so với trung bình vòng tròn
 * các đêm trước (tối đa 7 đêm gần nhất, đêm gần nhất đứng đầu). `null` khi chưa có đêm trước nào.
 */
export function sleepConsistency(night: NightTimes, previous: readonly NightTimes[]): number | null {
  const recent = previous.slice(0, SLEEP.consistency.nights);
  const meanStart = circularMeanMinutes(recent.map((n) => vnMinuteOfDay(n.sleepStart)));
  const meanEnd = circularMeanMinutes(recent.map((n) => vnMinuteOfDay(n.sleepEnd)));
  if (meanStart === null || meanEnd === null) return null;
  const dStart = circularDiff(vnMinuteOfDay(night.sleepStart), meanStart);
  const dEnd = circularDiff(vnMinuteOfDay(night.sleepEnd), meanEnd);
  const score = 100 - (((dStart + dEnd) / 2) * 100) / SLEEP.consistency.scaleMinutes;
  return Math.min(100, Math.max(0, score));
}

/**
 * Hiệu quả ngủ (§5.3) = ngủ thực / (giờ dậy − giờ bắt đầu ngủ) × 100. Dữ liệu chỉ có giờ bắt đầu ngủ
 * Garmin chốt, không có giờ lên giường (signoff Q15).
 */
function sleepEfficiency(night: NightInput): number | null {
  const inBedMin = (night.sleepEnd.getTime() - night.sleepStart.getTime()) / MS_PER_MINUTE;
  return inBedMin > 0 ? (night.asleepMin / inBedMin) * 100 : null;
}

/** Ngủ phục hồi (§5.3) = (sâu + REM) / ngủ thực × 100. */
function restorative(night: NightInput): number | null {
  const { deep, rem } = night.stageMin;
  if (deep === null || rem === null || !(night.asleepMin > 0)) return null;
  return ((deep + rem) / night.asleepMin) * 100;
}

export interface SleepScoreInput {
  /** Ngày D (ngày thức dậy). */
  date: LocalDate;
  /** Giấc ngủ chính Garmin chọn của ngày D; `null` khi không có dòng `sleeps` (Spec §3.2.1). */
  night: NightInput | null;
  profile: ProfileInput;
  /** Strain ngày D − 1. */
  strainYesterday: number | null;
  /** Nhu cầu và ngủ thực của 3 đêm trước, đêm D − 1 đứng đầu. */
  previousNights: readonly PreviousNightNeed[];
  /** Giờ ngủ, giờ dậy của tối đa 7 đêm trước, đêm D − 1 đứng đầu, cho độ đều. */
  previousNightTimes: readonly NightTimes[];
  /** Phút ngủ trưa khi không có giấc ngủ chính (có thì lấy `night.napMin`). */
  napMin?: number;
}

const component = (
  key: string,
  value: number | null,
  unit: ScoreComponent["unit"],
): ScoreComponent => ({ key, value, unit, baseline: null, z: null, weight: null, contribution: null });

/** Điểm Giấc ngủ ngày D (§5.1–§5.3), kèm thành phần và cờ. */
export function scoreSleep(input: SleepScoreInput): SleepResult {
  const { night } = input;
  const need = sleepNeed({
    date: input.date,
    profile: input.profile,
    strainYesterday: input.strainYesterday,
    previousNights: input.previousNights,
    napMin: night ? night.napMin : finiteOr(input.napMin, 0),
  });
  const flags: ScoreFlag[] = [...need.flags];
  const value = night && need.needMin > 0 ? Math.min(100, (night.asleepMin / need.needMin) * 100) : null;
  if (!night) flags.push("no_main_sleep");

  const secondary: SleepResult["secondary"] = {
    efficiencyPct: night ? sleepEfficiency(night) : null,
    consistency: night ? sleepConsistency(night, input.previousNightTimes) : null,
    restorativePct: night ? restorative(night) : null,
    debtMin: need.rawDebtMin,
  };

  return {
    value,
    band: value === null ? null : sleepBand(value),
    needMin: need.needMin,
    needParts: need.parts,
    secondary,
    components: [
      component("asleep", night ? night.asleepMin : null, "min"),
      component("need", need.needMin, "min"),
      component("need_base", need.parts.baseMin, "min"),
      component("need_strain_bonus", need.parts.strainBonusMin, "min"),
      component("need_debt", need.parts.debtMin, "min"),
      component("need_nap_deduction", need.parts.napDeductionMin, "min"),
      component("efficiency", secondary.efficiencyPct, "pct"),
      component("consistency", secondary.consistency, "pct"),
      component("restorative", secondary.restorativePct, "pct"),
      component("sleep_debt", secondary.debtMin, "min"),
    ],
    flags,
  };
}

export interface BedtimeInput {
  /** Ngày D hôm nay; đêm tối nay kết thúc sáng D + 1. */
  date: LocalDate;
  profile: Pick<ProfileInput, "birthYear" | "sleepNeedBaseMin">;
  /** Strain hôm nay (dự kiến) = max(Strain hiện tại, cận dưới Strain mục tiêu nếu còn buổi tập), lớp gọi tính. */
  expectedStrainToday: number | null;
  /** Nhu cầu và ngủ thực của 3 đêm trước tối nay, đêm vừa qua đứng đầu. */
  previousNights: readonly PreviousNightNeed[];
  /** Phút ngủ trưa của ngày sinh lý hôm nay. */
  napMin: number;
  /** Giờ báo thức `HH:mm` người dùng đặt; `null` thì dùng trung vị giờ dậy. */
  alarm: string | null;
  /** Giờ dậy các ngày gần đây; dùng tối đa 7 ngày đầu danh sách. */
  recentWakes: readonly Date[];
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Phút trong ngày từ `HH:mm`; `null` khi sai dạng. */
function parseHhMm(s: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/**
 * Giờ nên đi ngủ tối nay (§5.4) dạng `HH:mm` giờ Việt Nam (`Asia/Ho_Chi_Minh`), làm tròn phút gần nhất. Giờ dậy mục tiêu là báo thức, không có thì trung vị giờ dậy 7 ngày gần nhất. `null` khi
 * không có cả hai.
 */
export function bedtime(input: BedtimeInput): string | null {
  const wakes = input.recentWakes.slice(0, SLEEP.wakeTargetMedianDays).map(vnMinuteOfDay);
  const wakeTarget = input.alarm !== null ? parseHhMm(input.alarm) : wakes.length > 0 ? median(wakes) : null;
  if (wakeTarget === null) return null;
  const need = sleepNeed({
    date: input.date,
    profile: input.profile,
    strainYesterday: input.expectedStrainToday,
    previousNights: input.previousNights,
    napMin: input.napMin,
  });
  const raw = Math.round(wakeTarget - need.needMin - SLEEP.fallAsleepMinutes);
  const m = ((raw % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** Thời lượng kiểu Việt Nam `8g20p` (§2.5), làm tròn phút gần nhất. */
export function formatHoursMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  return `${Math.floor(total / 60)}g${pad2(total % 60)}p`;
}
