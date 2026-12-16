// Khuyến nghị trong ngày bằng luật cố định (Spec §10). Hàm thuần: cùng đầu vào cho cùng kết quả.
// Phạm vi: §10.1 (hồ sơ an toàn áp sau, ở `safety.ts`); mã khuyên đi khám (`rhr_very_high`, `spo2_low`) đi cùng dòng
// "Khuyên đi khám hoặc ốm" của §10.2 nên driver là `illness`, tiêu đề lấy từ `SEE_DOCTOR_HEADLINES`; §10.2 đủ sáu dòng; §10.3, §10.4, §10.5 (nước và mục tiêu
// phút cường độ tuần: phút vùng 2–5 của buổi tập so với mục tiêu trong hồ sơ); vùng tim theo mục tiêu thể lực
// (`facts.zoneGuidance`, chỉ chọn vùng ở dải xanh); §10.6 thở chậm và Năng lượng 14:00 khi người gọi truyền Căng thẳng, Năng lượng tự
// tính (không truyền thì bỏ và ghi `facts.skipped`). §10.7 (thói quen) bị bỏ và ghi vào `facts.skipped`. Luật §10.6
// không đổi driver nên không đổi thứ tự ưu tiên §10.1; Năng lượng 14:00 thấp chỉ hạ dòng tập cường độ cao.
// Thứ tự ưu tiên của driver: khuyên đi khám, ốm (nhật ký "Ốm / mệt" hoặc dấu hiệu sắp ốm) → HRV → nhịp nghỉ → nhịp thở → dải đỏ → chuỗi Strain cao (chỉ dải xanh) →
// dải vàng → xanh với ACWR cao → xanh.
import {
  DEFAULT_TRAINING_GOAL,
  DEFAULT_WEEKLY_INTENSITY_GOAL_MIN,
  SEE_DOCTOR_ALERT_CODES,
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
  JOURNAL_SICK_HEADLINE,
  RECOVERY_ITEMS,
  SEE_DOCTOR_HEADLINES,
  SKIPPED_REASONS,
  SLEEP_ITEMS,
  STRESS_ENERGY_ITEMS,
  TRAINING,
  intensityGoalItem,
  nutritionItem,
} from "./copy.js";
import { RECOMMEND } from "./params.js";
import { evaluateEnergyRule, evaluateStressRule } from "./stress-energy.js";
import type { RecommendInput } from "./types.js";
import { zoneGuidance } from "./zone-guidance.js";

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
  const c = input.checklist;
  if (c != null && c.goal !== (input.trainingGoal ?? DEFAULT_TRAINING_GOAL)) {
    bad(`Bảng kiểm của mục tiêu ${c.goal} không khớp mục tiêu thể lực ${input.trainingGoal ?? DEFAULT_TRAINING_GOAL}.`);
  }
  const w = input.intensityWeek;
  if (w !== null) {
    if (!DATE.test(w.weekStart) || w.weekStart > input.date) bad(`Đầu tuần phải là ngày YYYY-MM-DD không sau ${input.date}, nhận ${w.weekStart}.`);
    if (!(Number.isInteger(w.goalMin) && w.goalMin > 0)) bad(`Mục tiêu phút cường độ phải là số nguyên dương, nhận ${w.goalMin}.`);
    if (!(Number.isInteger(w.doneMin) && w.doneMin >= 0)) bad(`Phút cường độ đã đạt phải là số nguyên không âm, nhận ${w.doneMin}.`);
    for (const [key, v] of Object.entries(w.zones ?? {})) {
      if (!(Number.isInteger(v) && v >= 0)) bad(`Phút ${key} của tuần phải là số nguyên không âm, nhận ${v}.`);
    }
  }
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

/** Số ngày còn lại của tuần Thứ Hai–Chủ nhật tính từ `date` (kể cả `date`): Thứ Hai 7, Chủ nhật 1. */
export function daysLeftInWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Chủ nhật
  return weekday === 0 ? 1 : 8 - weekday;
}

/**
 * Kế hoạch buổi vùng 2 bù `remainingMin` phút trong `daysLeft` ngày: ít buổi nhất mà mỗi buổi ≤ 60 phút, chia đều
 * rồi làm tròn lên bội của 5 phút (không ngắn hơn 20 phút); `null` khi cần nhiều buổi hơn số ngày còn lại.
 */
export function intensityMakeUp(remainingMin: number, daysLeft: number): { count: number; minutes: number } | null {
  const { maxSessionMin, minSessionMin, roundToMin } = RECOMMEND.intensityGoal;
  const count = Math.ceil(remainingMin / maxSessionMin);
  if (count > daysLeft) return null;
  const minutes = Math.max(minSessionMin, Math.ceil(remainingMin / count / roundToMin) * roundToMin);
  return { count, minutes };
}

/** Driver mà hôm nay không bù cường độ: ốm, cảnh báo §9, dải đỏ, ngày nhẹ sau chuỗi Strain cao. */
export const HOLD_BACK_DRIVERS: ReadonlySet<RecommendationDriver> = new Set([
  "illness",
  "hrv_low_streak",
  "rhr_high_streak",
  "resp_high",
  "recovery_red",
  "strain_streak",
]);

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

/** Phút cường độ tuần của facts: chỉ là số đếm từ vùng tim buổi tập, không phụ thuộc dải Hồi phục. */
function intensityWeekFacts(week: RecommendInput["intensityWeek"]): RecommendationFacts["intensityWeek"] {
  if (week === null) return null;
  const { weekStart, goalMin, doneMin, zones } = week;
  return { weekStart, goalMin, doneMin, remainingMin: Math.max(0, goalMin - doneMin), ...(zones === undefined ? {} : { zones: { ...zones } }) };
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
    intensityWeek: intensityWeekFacts(input.intensityWeek),
    waterMl: null,
    topSport28d: input.topSport28d,
    skipped,
    checklist: input.checklist ?? null,
  });

  if (zone === null) {
    const facts = emptyFacts();
    facts.acwr = null;
    facts.loadBand = null;
    facts.sleepDebtMin = null;
    facts.sleepConsistency = null;
    facts.bedtime = null;
    facts.topSport28d = null;
    facts.zoneGuidance = null;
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
  const sickJournal = input.sickJournal === true;
  // Khuyên đi khám (§10.1 mục 1) dùng chung dòng "Khuyên đi khám hoặc ốm" của §10.2: nghỉ, Strain mục tiêu ≤ 8.
  const seeDoctor = alerts.filter((a) => (SEE_DOCTOR_ALERT_CODES as readonly string[]).includes(a.code));
  if (seeDoctor.length > 0 || sickJournal || has("illness")) driver = "illness";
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

  // Vùng tim theo mục tiêu thể lực: an toàn trước (giữ sức, tải cao, dải vàng), rồi nhóm vùng thiếu nhiều nhất của tuần.
  const guidance = zoneGuidance({
    goal: input.trainingGoal ?? DEFAULT_TRAINING_GOAL,
    zones: input.intensityWeek?.zones ?? null,
    goalMin: input.intensityWeek?.goalMin ?? DEFAULT_WEEKLY_INTENSITY_GOAL_MIN,
    recoveryZone: zone,
    acwr: input.load?.acwr ?? null,
    holdBack: HOLD_BACK_DRIVERS.has(driver),
    checklist: input.checklist ?? null,
    hardYesterday: input.hardSessionYesterday === true,
  });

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
        return TRAINING.green(sport, guidance.focusZone, guidance);
    }
  };
  // §10.6 Năng lượng 14:00 dưới 30: không gợi ý cường độ cao (chỉ dòng xanh thường là cường độ cao).
  const energyFacts = input.energyToday ? evaluateEnergyRule(input.energyToday, input.date) : null;
  const lowEnergyHighIntensity = energyFacts?.low === true && driver === "recovery_green";
  const text = lowEnergyHighIntensity ? STRESS_ENERGY_ITEMS.lowEnergyTraining : trainingText();
  items.push({ kind: "training", text });

  // §10.5 mục tiêu phút cường độ tuần: thấp hơn dải Hồi phục (§10.1 mục 6), nên ốm, cảnh báo, dải đỏ và chuỗi Strain
  // cao chỉ báo phần thiếu chứ không gợi ý bù. Đã đạt mục tiêu thì không có dòng (khuyến nghị chỉ nêu việc cần làm).
  let intensityWeek: RecommendationFacts["intensityWeek"] = null;
  if (input.intensityWeek === null) skipped.push({ rule: "intensity_goal", reason: SKIPPED_REASONS.intensityGoal });
  else {
    intensityWeek = intensityWeekFacts(input.intensityWeek)!;
    const { goalMin, remainingMin } = intensityWeek;
    if (remainingMin > 0) {
      const holdBack = HOLD_BACK_DRIVERS.has(driver);
      items.push({
        kind: "training",
        text: intensityGoalItem(
          remainingMin,
          goalMin,
          holdBack ? { holdBack: true } : { holdBack: false, sessions: intensityMakeUp(remainingMin, daysLeftInWeek(input.date)) },
        ),
      });
    }
  }

  // §10.3 giấc ngủ.
  if (input.bedtime !== null) items.push({ kind: "sleep", text: SLEEP_ITEMS.bedtime(input.bedtime, input.sleepNeedMin) });
  else skipped.push({ rule: "bedtime", reason: SKIPPED_REASONS.bedtime });
  if (input.sleepDebtMin === null) skipped.push({ rule: "sleep_debt", reason: SKIPPED_REASONS.sleepDebt });
  else if (input.sleepDebtMin > RECOMMEND.sleep.debtAboveMin) items.push({ kind: "sleep", text: SLEEP_ITEMS.debt(input.sleepDebtMin) });
  if (input.sleepConsistency === null) skipped.push({ rule: "sleep_consistency", reason: SKIPPED_REASONS.sleepConsistency });
  else if (input.sleepConsistency < RECOMMEND.sleep.consistencyBelow) {
    items.push({ kind: "sleep", text: SLEEP_ITEMS.consistency(input.sleepConsistency) });
  }

  // §10.4 hồi phục; mã khuyên đi khám đứng đầu phần này.
  for (const alert of seeDoctor) {
    items.push({
      kind: "recovery",
      text: alert.code === "rhr_very_high" ? RECOVERY_ITEMS.rhrVeryHigh(alert.series) : RECOVERY_ITEMS.spo2Low(alert.series),
    });
  }
  const hrv = has("hrv_low_streak");
  if (hrv) items.push({ kind: "recovery", text: RECOVERY_ITEMS.hrvLow(hrv.series) });
  // Nhịp nghỉ rất cao (khuyên đi khám) đã nêu cùng chuỗi số ở dòng trên: không lặp dòng nhịp nghỉ cao.
  const rhr = has("rhr_very_high") ? undefined : has("rhr_high_streak");
  if (rhr) items.push({ kind: "recovery", text: RECOVERY_ITEMS.rhrHigh(rhr.series) });
  const resp = has("resp_high");
  if (resp) items.push({ kind: "recovery", text: RECOVERY_ITEMS.respHigh(resp.series) });
  if (zone === "red") {
    const sleepWorst = sleepIsWorstComponent(input);
    if (sleepWorst === null) skipped.push({ rule: "nap", reason: SKIPPED_REASONS.sleepScore });
    else if (sleepWorst) items.push({ kind: "recovery", text: RECOVERY_ITEMS.nap });
  }

  // §10.5 dinh dưỡng: chỉ có nước.
  const nutrition = RECOMMEND.nutrition;
  const waterMl =
    input.weightKg === null
      ? null
      : Math.round(nutrition.waterMlPerKg * input.weightKg + nutrition.waterMlPerExerciseHour * input.exerciseHoursToday);
  if (input.weightKg === null) skipped.push({ rule: "water", reason: SKIPPED_REASONS.weight });
  const nutritionText = nutritionItem(waterMl);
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
  facts.intensityWeek = intensityWeek;
  facts.waterMl = waterMl;
  facts.zoneGuidance = guidance;
  if (stressFacts !== undefined) facts.stress = stressFacts;
  if (energyFactsOut !== undefined) facts.energy = energyFactsOut;
  const firstSeeDoctor = seeDoctor[0]?.code as keyof typeof SEE_DOCTOR_HEADLINES | undefined;
  const headline = firstSeeDoctor !== undefined
    ? SEE_DOCTOR_HEADLINES[firstSeeDoctor]
    : lowEnergyHighIntensity
    ? STRESS_ENERGY_ITEMS.lowEnergyHeadline
    : sickJournal
      ? JOURNAL_SICK_HEADLINE
      : HEADLINES[driver];
  return { status: "ready", driver, headline, items, targetStrain: target, facts };
}
