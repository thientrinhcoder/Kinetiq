// Khuyến nghị trong ngày bằng luật cố định (Spec §10). Hàm thuần: cùng đầu vào cho cùng kết quả.
// Phạm vi: §10.1 không có "khuyên đi khám" và hồ sơ trợ lý; §10.2 đủ sáu dòng; §10.3, §10.4, §10.5; §10.6
// thở chậm và Năng lượng 14:00 khi người gọi truyền Căng thẳng, Năng lượng tự tính (không truyền thì bỏ và
// ghi `facts.skipped` như trước). §10.7 (thói quen) bị bỏ và ghi vào `facts.skipped`. Luật §10.6 không đổi
// driver nên không đổi thứ tự ưu tiên §10.1; Năng lượng 14:00 thấp chỉ hạ dòng tập cường độ cao.
// Thứ tự ưu tiên của driver: ốm → HRV → nhịp nghỉ → nhịp thở → dải đỏ → chuỗi Strain cao (chỉ dải xanh) →
// dải vàng → xanh với ACWR cao → xanh.
import {
  recoveryZoneOf,
  type Recommendation,
  type RecommendationDriver,
  type RecommendationFacts,
  type RecommendationItem,
} from "@kinetiq/contracts";
import { evaluateAlerts, type RecommendationAlert, type RecommendationSkipped } from "../alerts.js";
import { zScore } from "../baseline.js";
import { BASELINE, RECOVERY } from "../params/v1.js";
import type { BaselineStats } from "../types.js";
import {
  HEADLINES,
  RECOVERY_ITEMS,
  SKIPPED_REASONS,
  SLEEP_ITEMS,
  STRESS_ENERGY_ITEMS,
  TRAINING,
  nutritionItem,
} from "./copy.js";
import { RECOMMEND } from "./params.js";
import { evaluateEnergyRule, evaluateStressRule } from "./stress-energy.js";
import type { RecommendInput } from "./types.js";

const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function validate(input: RecommendInput): void {
  const bad = (msg: string): never => {
    throw new RangeError(msg);
  };
  if (!DATE.test(input.date)) bad(`Ngày phải có dạng YYYY-MM-DD, nhận ${input.date}.`);
  if (input.bedtime !== null && !CLOCK.test(input.bedtime)) bad(`Giờ nên đi ngủ phải có dạng HH:mm, nhận ${input.bedtime}.`);
  const r = input.recovery;
  if (r !== null) {
    if (!Number.isFinite(r.value) || r.value < 0 || r.value > 100) bad(`Hồi phục phải nằm trong 0–100, nhận ${r.value}.`);
    if (recoveryZoneOf(Math.round(r.value)) !== r.zone) bad(`Dải ${r.zone} không khớp Hồi phục ${r.value}.`);
  }
  const nonNeg: [string, number | null][] = [
    ["ACWR", input.load?.acwr ?? null],
    ["Nợ ngủ", input.sleepDebtMin],
    ["Nhu cầu ngủ", input.sleepNeedMin],
    ["Số giờ vận động", input.exerciseHoursToday],
  ];
  for (const [name, v] of nonNeg) if (v !== null && !(Number.isFinite(v) && v >= 0)) bad(`${name} phải là số hữu hạn không âm, nhận ${v}.`);
  if (input.weightKg !== null && !(Number.isFinite(input.weightKg) && input.weightKg > 0)) {
    bad(`Cân nặng phải là số dương, nhận ${input.weightKg}.`);
  }
  if (input.sleepConsistency !== null && !(input.sleepConsistency >= 0 && input.sleepConsistency <= 100)) {
    bad(`Độ đều giấc ngủ phải nằm trong 0–100, nhận ${input.sleepConsistency}.`);
  }
}

/** Số ngày liên tiếp cuối chuỗi có Strain ≥ ngưỡng; ngày `null` cắt chuỗi. */
function highStrainStreak(strains: readonly (number | null)[]): number {
  let n = 0;
  for (let i = strains.length - 1; i >= 0; i--) {
    const s = strains[i];
    if (s === null || s === undefined || s < RECOMMEND.strainStreak.strain) break;
    n++;
  }
  return n;
}

/** `HH:mm` lùi `hours` giờ, quay vòng 24 giờ (giờ ngủ sau nửa đêm cho hạn cùng ngày dương lịch). */
function clockMinus(clock: string, hours: number): string {
  const [h, m] = clock.split(":").map(Number) as [number, number];
  const total = (((h * 60 + m - hours * 60) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const round1 = (v: number): number => Math.min(21, Math.max(0, Math.round(v * 10) / 10));
const usable = (s: BaselineStats): boolean => s.stage !== "learning" && s.mu !== null && s.sigma !== null;

/**
 * Thành phần z âm nhất của Hồi phục (§4.1) có phải giấc ngủ không: z_sleep < 0 và ≤ mọi z khác tính được
 * (z_hrv, z_rhr, z_rr của ngày đang xét). Hòa thì tính là giấc ngủ.
 */
function sleepIsWorstComponent(input: RecommendInput): boolean | null {
  if (input.sleepScore === null) return null;
  const zSleep = Math.min(
    BASELINE.zClamp,
    Math.max(-BASELINE.zClamp, (input.sleepScore - RECOVERY.sleepZ.center) / RECOVERY.sleepZ.scale),
  );
  if (zSleep >= 0) return false;
  const today = input.recentReadings.find((r) => r.date === input.date);
  const others: number[] = [];
  if (input.hrvZ !== null) others.push(input.hrvZ);
  if (today?.restingHrBpm != null && usable(input.baselines.restingHr)) {
    others.push(-zScore(today.restingHrBpm, input.baselines.restingHr)!);
  }
  if (today?.respirationBrpm != null && usable(input.baselines.respiration)) {
    others.push(-Math.max(0, zScore(today.respirationBrpm, input.baselines.respiration)! - RECOVERY.respirationPenaltyFromSigma));
  }
  return others.every((z) => zSleep <= z);
}

export function recommend(input: RecommendInput): Recommendation {
  validate(input);
  const { alerts, skipped: alertSkipped } = evaluateAlerts({
    date: input.date,
    recentReadings: input.recentReadings,
    baselines: input.baselines,
    illnessSigns: input.illnessSigns,
  });
  const skipped: RecommendationSkipped[] = [...alertSkipped];
  const streakDays = highStrainStreak(input.strainLast7Days);

  const recoveryScore = input.recovery === null ? null : Math.round(input.recovery.value);
  const zone = recoveryScore === null ? null : recoveryZoneOf(recoveryScore);

  const emptyFacts = (): RecommendationFacts => ({
    recoveryZone: zone,
    recoveryScore,
    alerts,
    acwr: input.load?.acwr ?? null,
    loadBand: input.load?.band ?? null,
    highStrainStreakDays: streakDays,
    sleepDebtMin: input.sleepDebtMin,
    sleepConsistency: input.sleepConsistency,
    bedtime: input.bedtime,
    caffeineCutoff: null,
    dinnerCutoff: null,
    waterMl: null,
    topSport28d: input.topSport28d,
    skipped,
  });

  if (zone === null) {
    const facts = emptyFacts();
    facts.acwr = null;
    facts.loadBand = null;
    facts.sleepDebtMin = null;
    facts.sleepConsistency = null;
    facts.bedtime = null;
    facts.topSport28d = null;
    skipped.push({ rule: "recovery_zone", reason: SKIPPED_REASONS.recoveryZone });
    return {
      status: "insufficient_data",
      driver: "none",
      headline: HEADLINES.none,
      items: [{ kind: "sleep", text: SLEEP_ITEMS.learning }],
      targetStrain: null,
      facts,
    };
  }

  const has = (code: RecommendationAlert["code"]) => alerts.find((a) => a.code === code);
  const highLoad = input.load !== null && input.load.acwr > RECOMMEND.acwrHigh;
  let driver: RecommendationDriver;
  if (has("illness")) driver = "illness";
  else if (has("hrv_low_streak")) driver = "hrv_low_streak";
  else if (has("rhr_high_streak")) driver = "rhr_high_streak";
  else if (has("resp_high")) driver = "resp_high";
  else if (zone === "red") driver = "recovery_red";
  else if (zone === "green" && streakDays >= RECOMMEND.strainStreak.minDays) driver = "strain_streak";
  else if (zone === "yellow") driver = "recovery_yellow";
  else driver = highLoad ? "recovery_green_high_load" : "recovery_green";

  // Strain mục tiêu: dòng chỉ có "≤" thì không có cận dưới; dòng "theo 6.5" lấy khoảng từ đầu vào.
  const t = input.target;
  if (t === null) skipped.push({ rule: "target_strain", reason: SKIPPED_REASONS.target });
  const capped = (cap: number) => ({ min: null, max: round1(Math.min(cap, t?.max ?? cap)) });
  let target: { min: number | null; max: number } | null;
  if (driver === "illness" || has("hrv_low_streak") || has("rhr_high_streak") || has("resp_high")) {
    target = capped(RECOMMEND.caps.sickOrAlert);
  } else if (driver === "recovery_red") {
    target = capped(RECOMMEND.caps.red);
  } else if (driver === "strain_streak") {
    target = capped(RECOMMEND.strainStreak.cap);
  } else if (t === null) {
    target = null;
  } else {
    let max = t.max;
    // Ngày nhẹ sau chuỗi Strain cao áp cả khi dải vàng.
    if (streakDays >= RECOMMEND.strainStreak.minDays) max = Math.min(max, RECOMMEND.strainStreak.cap);
    target = { min: round1(Math.min(t.min, max)), max: round1(max) };
  }

  if (input.load === null) skipped.push({ rule: "load", reason: SKIPPED_REASONS.load });
  const sport = input.topSport28d;

  const items: RecommendationItem[] = [];
  const trainingText = (): string => {
    switch (driver) {
      case "illness":
      case "hrv_low_streak":
      case "rhr_high_streak":
      case "resp_high":
        return TRAINING.illness();
      case "recovery_red":
        return TRAINING.red();
      case "strain_streak":
        return TRAINING.strainStreak();
      case "recovery_yellow":
        return TRAINING.yellow();
      case "recovery_green_high_load":
        return TRAINING.greenHighLoad();
      default:
        return TRAINING.green(sport);
    }
  };
  // §10.6 Năng lượng 14:00 dưới 30: không gợi ý cường độ cao (chỉ dòng xanh thường là cường độ cao).
  const energyFacts = input.energyToday ? evaluateEnergyRule(input.energyToday, input.date) : null;
  const lowEnergyHighIntensity = energyFacts?.low === true && driver === "recovery_green";
  const text = lowEnergyHighIntensity ? STRESS_ENERGY_ITEMS.lowEnergyTraining : trainingText();
  items.push({ kind: "training", text });

  // §10.3 giấc ngủ.
  if (input.bedtime !== null) items.push({ kind: "sleep", text: SLEEP_ITEMS.bedtime(input.bedtime, input.sleepNeedMin) });
  else skipped.push({ rule: "bedtime", reason: SKIPPED_REASONS.bedtime });
  if (input.sleepDebtMin === null) skipped.push({ rule: "sleep_debt", reason: SKIPPED_REASONS.sleepDebt });
  else if (input.sleepDebtMin > RECOMMEND.sleep.debtAboveMin) items.push({ kind: "sleep", text: SLEEP_ITEMS.debt(input.sleepDebtMin) });
  if (input.sleepConsistency === null) skipped.push({ rule: "sleep_consistency", reason: SKIPPED_REASONS.sleepConsistency });
  else if (input.sleepConsistency < RECOMMEND.sleep.consistencyBelow) {
    items.push({ kind: "sleep", text: SLEEP_ITEMS.consistency(input.sleepConsistency) });
  }

  // §10.4 hồi phục.
  const hrv = has("hrv_low_streak");
  if (hrv) items.push({ kind: "recovery", text: RECOVERY_ITEMS.hrvLow(hrv.series) });
  const rhr = has("rhr_high_streak");
  if (rhr) items.push({ kind: "recovery", text: RECOVERY_ITEMS.rhrHigh(rhr.series) });
  const resp = has("resp_high");
  if (resp) items.push({ kind: "recovery", text: RECOVERY_ITEMS.respHigh(resp.series) });
  if (zone === "red") {
    const sleepWorst = sleepIsWorstComponent(input);
    if (sleepWorst === null) skipped.push({ rule: "nap", reason: SKIPPED_REASONS.sleepScore });
    else if (sleepWorst) items.push({ kind: "recovery", text: RECOVERY_ITEMS.nap });
  }

  // §10.5 dinh dưỡng, nước.
  const nutrition = RECOMMEND.nutrition;
  const caffeineCutoff = input.bedtime === null ? null : clockMinus(input.bedtime, nutrition.caffeineHoursBeforeBed);
  const dinnerCutoff = input.bedtime === null ? null : clockMinus(input.bedtime, nutrition.dinnerHoursBeforeBed);
  const waterMl =
    input.weightKg === null
      ? null
      : Math.round(nutrition.waterMlPerKg * input.weightKg + nutrition.waterMlPerExerciseHour * input.exerciseHoursToday);
  if (input.weightKg === null) skipped.push({ rule: "water", reason: SKIPPED_REASONS.weight });
  const nutritionText = nutritionItem({ caffeineCutoff, dinnerCutoff, waterMl });
  if (nutritionText !== null) items.push({ kind: "nutrition", text: nutritionText });

  // §10.6 Căng thẳng và Năng lượng tự tính; người gọi chưa truyền thì bỏ như trước E5.
  let stressFacts: RecommendationFacts["stress"];
  let energyFactsOut: RecommendationFacts["energy"];
  if (input.stressDays === undefined && input.energyToday === undefined) {
    skipped.push({ rule: "stress_energy", reason: SKIPPED_REASONS.stressEnergy });
  } else {
    const stress = evaluateStressRule(input.stressDays ?? [], input.date);
    if (stress.status === "skipped") {
      stressFacts = null;
      skipped.push({ rule: "stress_breathing", reason: SKIPPED_REASONS[stress.reason] });
    } else {
      stressFacts = stress.facts;
      if (stress.facts.breathingAt !== null) {
        items.push({ kind: "recovery", text: STRESS_ENERGY_ITEMS.breathing(stress.facts.breathingAt) });
      }
    }
    energyFactsOut = energyFacts;
    if (energyFacts === null) skipped.push({ rule: "energy_rest", reason: SKIPPED_REASONS.energyAt1400 });
    else if (energyFacts.low) items.push({ kind: "recovery", text: STRESS_ENERGY_ITEMS.rest(energyFacts.at1400) });
  }
  skipped.push({ rule: "journal_habits", reason: SKIPPED_REASONS.journalHabits });

  const facts = emptyFacts();
  facts.caffeineCutoff = caffeineCutoff;
  facts.dinnerCutoff = dinnerCutoff;
  facts.waterMl = waterMl;
  if (stressFacts !== undefined) facts.stress = stressFacts;
  if (energyFactsOut !== undefined) facts.energy = energyFactsOut;
  const headline = lowEnergyHighIntensity ? STRESS_ENERGY_ITEMS.lowEnergyHeadline : HEADLINES[driver];
  return { status: "ready", driver, headline, items, targetStrain: target, facts };
}
