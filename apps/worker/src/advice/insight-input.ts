// Đầu vào của nhận định AI (Spec §10.8) từ dữ kiện đã đọc của ngày, và vân tay của nó. Khung chiều và tối: số còn đang đổi
// (Strain, bước, Căng thẳng trong ngày) chỉ thành câu nhận xét theo mức, nên chênh vài phần mười không đổi vân tay, còn
// buổi tập mới, mục tiêu hay kê bài đổi thì có.
import { createHash } from "node:crypto";
import { DEFAULT_AGENT_PROFILE, type AdviceFigure, type AdviceWindow, type DayAdvice } from "@kinetiq/contracts";
import { INSIGHT_PROMPT_VERSION, insightPayload, isUnwellDay, redactGoal, type AiCredentials, type InsightHistory, type InsightInput } from "@kinetiq/agent";
import type { AiSettingsRow } from "@kinetiq/db";
import { capitalize, fmt1, fmtDuration, fmtInt, sportLabel, TRAINING_GOAL_LABELS } from "@kinetiq/scoring";
import type { DayLimitFlags } from "./day-advice.js";
import type { DayFacts } from "./day-facts.js";
import { baselineMean } from "./tile-baseline.js";

/** Lệch nền từ mức này mới gọi là cao hay thấp hơn. */
const STRESS_DIFF = 0.15;

const figure = (label: string, value: number, unit: string | null, display: string): AdviceFigure => ({ label, value, unit, display });
const round1 = (v: number): number => Math.round(v * 10) / 10;
const clockMinutes = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/**
 * Số của ngày không đổi giữa hai lần đồng bộ (đêm qua, hôm qua, tuần), cùng nhãn với chip của bản sáng: bộ lọc lịch sử
 * của gói trợ lý nhận ra số hôm nay theo nhãn.
 */
function dayFigures(facts: DayFacts, rules: DayAdvice): AdviceFigure[] {
  const { date, metrics, sleeps, recommendInput: input, recommendation: rec } = facts;
  const out: AdviceFigure[] = [];
  const today = metrics.find((m) => m.date === date);
  const asleep = sleeps.find((s) => s.date === date)?.asleepSeconds;
  const hrvBase = baselineMean(date, new Map(metrics.map((m) => [m.date, m.hrvNightMs])));
  const rhrBase = baselineMean(date, new Map(metrics.map((m) => [m.date, m.restingHrBpm])));
  const { recoveryScore, sleepDebtMin, bedtime, intensityWeek } = rec.facts;
  if (recoveryScore !== null) out.push(figure("Hồi phục", recoveryScore, "pct", `${recoveryScore}%`));
  if (today?.hrvNightMs != null) out.push(figure("HRV đêm qua", Math.round(today.hrvNightMs), "ms", `${Math.round(today.hrvNightMs)} ms`));
  if (hrvBase !== null) out.push(figure("Nền HRV", round1(hrvBase), "ms", `${fmt1(hrvBase)} ms`));
  if (today?.restingHrBpm != null) out.push(figure("Nhịp tim nghỉ", today.restingHrBpm, "bpm", `${today.restingHrBpm} bpm`));
  if (rhrBase !== null) out.push(figure("Nền nhịp nghỉ", round1(rhrBase), "bpm", `${fmt1(rhrBase)} bpm`));
  if (asleep !== undefined) out.push(figure("Ngủ đêm qua", Math.round(asleep / 60), "min", fmtDuration(Math.round(asleep / 60))));
  if (input.sleepScore !== null) out.push(figure("Điểm Giấc ngủ", Math.round(input.sleepScore), null, `${Math.round(input.sleepScore)}`));
  if (sleepDebtMin !== null) out.push(figure("Nợ ngủ", Math.round(sleepDebtMin), "min", fmtDuration(Math.round(sleepDebtMin))));
  const yesterdayStrain = input.strainLast7Days.at(-2) ?? null;
  if (input.weightKg !== null) out.push(figure("Cân nặng", round1(input.weightKg), "kg", `${fmt1(input.weightKg)} kg`));
  if (yesterdayStrain !== null) out.push(figure("Strain hôm qua", yesterdayStrain, "strain", fmt1(yesterdayStrain)));
  const yesterdayStress = rec.facts.stress?.yesterdayAvg ?? null;
  if (yesterdayStress !== null) out.push(figure("Căng thẳng hôm qua", Math.round(yesterdayStress), null, fmtInt(yesterdayStress)));
  if (intensityWeek !== null) {
    out.push(figure("Cường độ tuần", intensityWeek.doneMin, "min", `${fmtInt(intensityWeek.doneMin)}/${fmtInt(intensityWeek.goalMin)} phút`));
  }
  if (bedtime !== null) out.push(figure("Giờ nên đi ngủ", clockMinutes(bedtime), "clock", bedtime));
  // Mục tiêu đã qua trần an toàn của hồ sơ: lấy đúng chip của bản luật, ẩn khi bản luật ẩn (dưới 18 tuổi).
  const target = [...rules.sections.flatMap((s) => s.reason.figures), ...(rules.summary?.figures ?? [])].find((f) => f.label === "Strain mục tiêu");
  if (target) out.push(target);
  return out;
}

/** Nhận xét theo mức về số đang đổi trong ngày. */
function dayObservations(facts: DayFacts, rules: DayAdvice): string[] {
  if (rules.window === "morning") return [];
  const out: string[] = [];
  const strain = facts.scoreDay.strain.value;
  const target = rules.prescription?.targetStrain ?? rules.summary?.strain.target ?? null;
  if (strain === null) out.push("Strain hôm nay chưa có");
  else if (target !== null) {
    if (strain > target.max) out.push("Strain hôm nay đã trên khoảng mục tiêu");
    else if (target.min !== null && strain < target.min) out.push("Strain hôm nay còn dưới khoảng mục tiêu");
    else out.push("Strain hôm nay nằm trong khoảng mục tiêu");
  }
  if (facts.activities.length === 0) out.push("Hôm nay chưa có buổi tập nào được ghi");
  if (rules.window !== "evening") return out;

  const steps = facts.metrics.find((m) => m.date === facts.date)?.steps ?? null;
  const stepsBase = baselineMean(facts.date, new Map(facts.metrics.map((m) => [m.date, m.steps])));
  if (steps !== null && stepsBase !== null) out.push(steps >= stepsBase ? "Số bước hôm nay đã bằng hoặc hơn mức thường ngày" : "Số bước hôm nay còn dưới mức thường ngày");
  const stress = facts.stressEnergy.derived.get(facts.date)?.stress?.avg ?? null;
  const stressBase = baselineMean(facts.date, new Map(facts.stressEnergy.stressDays.map((d) => [d.date, d.avg])));
  if (stress !== null && stressBase !== null && stressBase > 0) {
    const diff = (stress - stressBase) / stressBase;
    out.push(`Căng thẳng hôm nay ${diff > STRESS_DIFF ? "cao hơn" : diff < -STRESS_DIFF ? "thấp hơn" : "gần bằng"} mức thường ngày`);
  }
  if (rules.summary?.journal === "missing") out.push("Nhật ký hôm nay chưa ghi");
  return out;
}

/** Buổi đã tập: tên môn và số phút. Tên người dùng đặt cho buổi tập không đi vào đây. */
function doneActivities(facts: DayFacts, window: AdviceWindow): AdviceFigure[] {
  if (window === "morning") return [];
  return facts.activities.map((a) => {
    const minutes = Math.round(a.durationMin);
    return figure(capitalize(sportLabel(a.type) ?? "Hoạt động"), minutes, "min", `${minutes} phút`);
  });
}

export function buildInsightInput(
  rules: DayAdvice,
  facts: DayFacts,
  settings: Pick<AiSettingsRow, "goal" | "addressForm">,
  historyAllowed: boolean,
  history: InsightHistory | null,
  limits: InsightInput["limits"],
): InsightInput {
  const { trainingGoal, topSport28d } = facts.recommendInput;
  return {
    rules,
    limits,
    trainingGoal: TRAINING_GOAL_LABELS[trainingGoal ?? "maintain"],
    usualSport: sportLabel(topSport28d),
    day: dayFigures(facts, rules),
    observations: dayObservations(facts, rules),
    activities: doneActivities(facts, rules.window),
    goal: settings.goal,
    addressForm: settings.addressForm,
    historyAllowed,
    history,
  };
}

/** Vân tay chỉ xét số liệu; đổi hồ sơ an toàn đã có `profileVersion`. */
const NO_LIMITS: InsightInput["limits"] = {
  profile: DEFAULT_AGENT_PROFILE,
  age: null,
  hrZones: { restingHrBpm: null, hrMaxBpm: 1, zoneFloorsBpm: null },
  sick: false,
  strainCapReached: false,
};

const sha = (value: unknown): string => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 32);

/**
 * Vân tay số liệu: đổi là nhận định cũ không còn đúng. Bản sáng đủ dữ liệu giữ cố định cả ngày nên chỉ phụ thuộc ngày,
 * phiên bản hồ sơ an toàn và việc có dấu hiệu ốm hay không. Luôn tính trên dữ liệu đầy đủ; quyền đọc lịch sử nằm ở `insightConfigHash`.
 */
export function insightDataHash(rules: DayAdvice, facts: DayFacts | null, ready: boolean, profileVersion: string | null, flags: DayLimitFlags): string {
  const base = { prompt: INSIGHT_PROMPT_VERSION, date: rules.date, window: rules.window };
  if (rules.window === "morning" && ready) return sha({ ...base, ready, profileVersion, unwell: isUnwellDay(rules, flags) });
  if (facts === null) throw new Error("Vân tay nhận định cần dữ kiện của ngày");
  const { thamKhaoTuCongThuc, mucTieuTheLuc, trongNgay } = insightPayload(buildInsightInput(rules, facts, { goal: null, addressForm: "ban" }, true, null, NO_LIMITS));
  return sha({ ...base, profileVersion, ...flags, thamKhaoTuCongThuc, mucTieuTheLuc, trongNgay, alerts: rules.alerts.map((a) => a.code) });
}

/** Vân tay lựa chọn của người dùng: hãng, mô hình, quyền đọc lịch sử, mục tiêu, xưng hô. */
export function insightConfigHash(
  credentials: Pick<AiCredentials, "provider" | "model">,
  historyAllowed: boolean,
  settings: Pick<AiSettingsRow, "goal" | "addressForm">,
): string {
  const { provider, model } = credentials;
  return sha({ provider, model, historyAllowed, goal: redactGoal(settings.goal), addressForm: settings.addressForm });
}
