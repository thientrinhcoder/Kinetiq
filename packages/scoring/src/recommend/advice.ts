// Lời khuyên theo khung giờ (Spec §10.8) dựng bằng luật từ `recommend()`, kê bài (§10.2, §8), lớp lọc an toàn (§10.9)
// và tác động thói quen (§10.7). Hàm thuần, không I/O: cùng đầu vào cho cùng `DayAdvice`.
//
// Quy ước chữ (docs/design/advice-card.md mục 4.3): `reason.text` chỉ nói xu hướng, số nằm ở `figures` (1–4 chip);
// `prescription.label` chỉ là tên môn hay tên bài, câu đủ thời lượng và cường độ nằm ở dòng đầu phần tập luyện. Mọi
// số trong chữ đến từ `facts`, đầu vào hoặc câu cố định, để bộ kiểm số của trợ lý so được.
import {
  ADVICE_SECTION_KINDS,
  DayAdviceSchema,
  HABIT_IMPACT,
  SEE_DOCTOR_ALERT_CODES,
  type AdviceFigure,
  type AdviceSection,
  type AdviceSectionKind,
  type AdviceWindow,
  type DayAdvice,
  type EveningSummary,
  type HabitImpact,
  type HrZoneMinutes,
  type Recommendation,
  type RecommendationDriver,
  type SafetyApplied,
  type TrainingPrescription,
} from "@kinetiq/contracts";
import { HABIT_METRIC_LABELS, fmtHabitNumber } from "../habit-impact-copy.js";
import { strongestClearMetric } from "../habit-impact.js";
import { hrZones, type HrZonesInput } from "../hr-zones.js";
import {
  finishBeforeLine,
  fmt1,
  fmtDuration,
  fmtInt,
  intensityGoalItem,
  strengthReminderLine,
  STRESS_ENERGY_ITEMS,
  ZONE2_TALK_TEST,
  zoneGuidanceTodayLine,
} from "./copy.js";
import { RECOMMEND } from "./params.js";
import { activityName, prescribeTraining, stretchSession } from "./prescription.js";
import { HOLD_BACK_DRIVERS, daysLeftInWeek, intensityMakeUp } from "./recommend.js";
import { applySafety, capStrainTarget, SAFETY, type SafetyProfile, type SafetyResult } from "./safety.js";
import { PRESCRIPTION_COPY, capitalize, sportLabel } from "./safety-copy.js";
import type { RecommendInput } from "./types.js";

/** Buổi tập của ngày cho tổng kết tối, đã sắp theo giờ bắt đầu. */
export interface AdviceActivityInput {
  /** Tên buổi của nguồn; `null` thì dùng tên môn. */
  name: string | null;
  /** Mã môn của nguồn, ví dụ `strength_training`. */
  sport: string | null;
  /** Giờ bắt đầu `HH:mm` giờ Việt Nam. */
  startTime: string;
  durationMin: number;
  strain: number | null;
  /** Phút theo vùng tim của buổi; `null` hoặc vắng khi nguồn không ghi vùng tim. */
  hrZones?: HrZoneMinutes | null;
}

/** Số của ngày cho tổng kết tối (Spec §10.8, khung `evening`). */
export interface AdviceEveningInput {
  /** Strain của ngày, một chữ số thập phân; `null` khi chưa có điểm. */
  strain: number | null;
  steps: number | null;
  /** Căng thẳng trung bình của chính ngày đó (Kinetiq). */
  stressAvg: number | null;
  /** Năng lượng Kinetiq: hôm nay là số hiện tại, ngày đã qua là số cuối ngày. */
  energyNow: number | null;
  activities: readonly AdviceActivityInput[];
  /** Phút theo vùng tim của mọi buổi trong ngày; `null` hoặc vắng khi không buổi nào có số vùng tim. */
  hrZones?: HrZoneMinutes | null;
  journal: EveningSummary["journal"];
}

export interface BuildAdviceInput {
  /** Ngày của lời khuyên, `YYYY-MM-DD` giờ Việt Nam. */
  date: string;
  /** Hôm nay giờ Việt Nam: giờ nên đi ngủ chỉ có trong tổng kết của hôm nay. */
  today: string;
  window: AdviceWindow;
  availableWindows: readonly AdviceWindow[];
  /** Thời điểm dựng, ISO có độ lệch múi giờ. */
  generatedAt: string;
  algoVersion: string;
  recommendation: Recommendation;
  /** Đầu vào đã đưa cho `recommend()` cùng ngày (nền, số đo đêm qua, cân nặng, Căng thẳng). */
  input: RecommendInput;
  /** Giấc ngủ chính đêm qua, phút; `null` khi chưa có. */
  asleepMin: number | null;
  /** Số ngày đã có dữ liệu cho chip bản lùi `x/14 ngày`. */
  calibration: { daysCollected: number; daysRequired: number };
  /**
   * Số gần nhất trước `date` khi đêm qua chưa có Hồi phục (bản lùi, docs/design/advice-card.md mục 8.2): nhãn chip
   * mang ngày của số. `null` khi chưa từng có.
   */
  lastKnown: { date: string; recovery: number | null; hrvMs: number | null } | null;
  /** Kê bài: vùng nhịp tim §8, hồ sơ an toàn, tuổi (từ năm sinh), Strain đã đạt (khung `training`). */
  training: { hrZones: HrZonesInput; profile: SafetyProfile; age: number | null; strainSoFar: number | null };
  /** Kết quả `habitImpacts` (mọi mục); hàm tự lấy tối đa 2 thói quen có chỉ số `clear`. */
  habits: readonly HabitImpact[];
  /** Số ngày đã ghi nhật ký trong 90 ngày gần nhất. */
  journalFilledDays: number;
  /**
   * Nền của ô HRV đêm và ô nhịp tim nghỉ trên màn Hôm nay (trung bình 28 ngày trước, `baselineMean`), để chip "Nền HRV"
   * và "Nền nhịp nghỉ" cùng số với chênh lệch của ô. `null` khi chưa đủ ngày.
   */
  tileBaselines: { hrvMs: number | null; restingHrBpm: number | null };
  /** Chỉ cần ở khung `evening`. */
  evening: AdviceEveningInput | null;
}

export const ADVICE_TITLES: Record<AdviceSectionKind, string> = {
  training: "Hoạt động",
  nutrition: "Dinh dưỡng và nước",
  sleep: "Giấc ngủ",
  recovery: "Hồi phục",
  stress: "Căng thẳng",
  habits: "Thói quen",
};

/** Câu cố định của lời khuyên theo khung giờ. Không calo, không thực đơn, không thực phẩm bổ sung, không liều. */
export const ADVICE_COPY = {
  trainingTitle: "Tập luyện",
  fallbackHeadline: "Tập vừa sức tới khi có số đêm qua",
  noPrescription: "Chưa đủ dữ liệu để kê bài, đeo đồng hồ khi ngủ để Kinetiq học cơ thể bạn",
  nutrition: {
    lightDay: "Ưu tiên bữa sáng đủ đạm, uống đủ nước",
    beforeSession: "Ăn bữa có tinh bột và đạm 1–2 giờ trước buổi tập",
    afterSession: "Bữa có đạm trong 1 giờ sau tập",
  },
  sleepDefault: "Giữ giờ ngủ và giờ dậy cố định, kể cả cuối tuần",
  recoveryDefault: {
    green: "Chưa cần ngày nghỉ; giữ nhịp sinh hoạt như hôm qua",
    yellow: "Giãn cơ nhẹ cuối ngày, ngủ sớm hơn thường lệ",
    red: "Nghỉ ngơi nhiều hơn hôm nay, giãn cơ nhẹ",
    none: "Đeo đồng hồ khi ngủ để Kinetiq học cơ thể bạn",
  },
  stressCalm: "Căng thẳng hôm qua thấp, chưa cần bài thở riêng",
  stressUnknown: "Đeo đồng hồ cả ngày để Kinetiq ước tính Căng thẳng",
  habitsNone: "Chưa có thói quen nào đủ dữ liệu để thấy liên quan. Ghi nhật ký tối nay để bắt đầu so sánh",
  trainingWindow: {
    reachedHeadline: "Đã đạt Strain mục tiêu",
    remainingHeadline: (remaining: number) => `Còn ${fmt1(remaining)} Strain nữa là tới mục tiêu`,
    under18Headline: "Buổi chiều: vận động vừa sức",
    noStrainHeadline: "Buổi chiều: tập theo kê bài sáng nay",
  },
  reasons: {
    driver: {
      illness: "Có dấu hiệu sắp ốm hoặc bạn ghi ốm trong nhật ký.",
      hrv_low_streak: "HRV thấp hơn nền nhiều ngày liền.",
      rhr_high_streak: "Nhịp tim nghỉ cao hơn nền nhiều ngày liền.",
      resp_high: "Nhịp thở khi ngủ cao hơn nền hai đêm liền.",
      strain_streak: "Strain cao nhiều ngày liền, cần một ngày nhẹ.",
      recovery_red: "Hồi phục thấp, cơ thể cần thêm thời gian.",
      recovery_yellow: "Hồi phục ở mức vừa.",
      recovery_green_high_load: "Hồi phục tốt nhưng tải tập tăng nhanh.",
      recovery_green: "Hồi phục cao và tải tập đang cân bằng.",
      none: "Chưa có Hồi phục của đêm qua.",
    } satisfies Record<RecommendationDriver, string>,
    seeDoctor: "Có chỉ số cần kiểm tra với bác sĩ, hôm nay chỉ vận động nhẹ.",
    lowEnergy: "Năng lượng chiều nay thấp, không tập cường độ cao.",
    fallback: "Chưa có số đêm qua, kê bài theo số gần nhất.",
    waterKnown: "Nước tính theo cân nặng và thời gian vận động hôm nay.",
    waterUnknown: "Chưa có cân nặng nên chưa tính lượng nước.",
    sleepDebt: "Còn nợ ngủ, cần lên giường sớm hơn vài đêm.",
    sleepIrregular: "Giờ ngủ các đêm còn lệch nhau.",
    sleepSteady: "Giấc ngủ đang đều.",
    sleepMissing: "Chưa có giấc ngủ đêm qua.",
    hrvAbove: "HRV đêm qua cao hơn nền của bạn.",
    hrvBelow: "HRV đêm qua thấp hơn nền của bạn.",
    hrvMissing: "Chưa có HRV đêm qua.",
    stressHigh: "Căng thẳng hôm qua cao hơn nền của bạn.",
    stressNormal: "Căng thẳng hôm qua trong mức thường của bạn.",
    stressMissing: "Chưa có Căng thẳng hôm qua.",
    habitsClear: "Chỉ nêu thói quen có liên quan rõ trong nhật ký gần đây.",
    habitsNone: "Cần ít nhất 5 lần có và 5 lần không có một thói quen.",
    trainingReached: "Strain hôm nay đã vào khoảng mục tiêu.",
    trainingBelow: "Strain hôm nay còn dưới mục tiêu.",
    trainingUnknown: "Chưa có Strain hôm nay.",
  },
} as const;

const MINUS = "−";
const fmt2 = (v: number): string => v.toFixed(2).replace(".", ",");
const shortDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const clockMinutes = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
const signed = (v: number, body: string): string => (v < 0 ? `${MINUS}${body}` : body);

const fig = (label: string, value: number, unit: string | null, display: string): AdviceFigure => ({ label, value, unit, display });

/** Khoảng Strain mục tiêu: `13,7–16,7`, hoặc `tối đa 8,0` khi chỉ có trần (hay hai cận trùng nhau). */
export const fmtTarget = (t: { min: number | null; max: number }): string =>
  t.min === null || t.min >= t.max ? `tối đa ${fmt1(t.max)}` : `${fmt1(t.min)}–${fmt1(t.max)}`;

const MAX_LINES = 4;
const MAX_FIGURES = 4;

/** Tối đa 4 dòng: dòng ưu tiên giữ nguyên; dòng thừa gộp vào dòng cuối được giữ bằng `; ` (an toàn không bị mất). */
export function fitLines(required: readonly string[], optional: readonly string[] = []): string[] {
  const lines = [...required];
  if (lines.length > MAX_LINES) {
    const head = lines.slice(0, MAX_LINES - 1);
    const merged = lines.slice(MAX_LINES - 1).join("; ");
    return [...head, merged];
  }
  for (const line of optional) if (lines.length < MAX_LINES) lines.push(line);
  return lines;
}

interface Context {
  input: BuildAdviceInput;
  rec: Recommendation;
  under18: boolean;
  pregnant: boolean;
  seeDoctor: boolean;
  /** Đêm qua chưa có Hồi phục mà có số gần nhất: dùng bản lùi. */
  fallback: boolean;
  /**
   * Strain mục tiêu đã qua trần an toàn của hồ sơ (`capStrainTarget`), dùng chung cho chip, khung chiều và tổng kết
   * tối; `null` ở bản lùi hay khi chưa có mục tiêu. Dưới 18 tuổi vẫn giữ số để so ngưỡng, nhưng không hiện.
   */
  target: { min: number | null; max: number } | null;
}

/** Chip thay thế khi phần không có số riêng: Hồi phục, số gần nhất kèm ngày, hoặc số ngày dữ liệu đã có. */
function anchorFigures(ctx: Context): AdviceFigure[] {
  const score = ctx.rec.facts.recoveryScore;
  if (score !== null) return [fig("Hồi phục", score, "pct", `${score}%`)];
  const last = ctx.input.lastKnown;
  if (last?.recovery != null) {
    const v = Math.round(last.recovery);
    return [fig(`Hồi phục ${shortDate(last.date)}`, v, "pct", `${v}%`)];
  }
  const { daysCollected, daysRequired } = ctx.input.calibration;
  return [fig("Ngày dữ liệu đã có", daysCollected, "day", `${daysCollected}/${daysRequired} ngày`)];
}

function section(kind: AdviceSectionKind, lines: string[], text: string, figures: AdviceFigure[], ctx: Context, title?: string): AdviceSection {
  const list = figures.length > 0 ? figures.slice(0, MAX_FIGURES) : anchorFigures(ctx);
  return { kind, title: title ?? ADVICE_TITLES[kind], lines, reason: { text, figures: list } };
}

/** Kê bài đã qua lớp lọc an toàn; `null` khi không kê được (chưa có Hồi phục và chưa từng có số). */
function safePrescription(ctx: Context, window: "morning" | "training"): SafetyResult | null {
  const { input, rec } = ctx;
  const t = input.training;
  // Năng lượng 14:00 thấp đổi dòng xanh thành tập nhẹ (§10.6): kê như dải vàng để buổi kê khớp câu.
  const lowEnergy = rec.facts.energy?.low === true && rec.driver === "recovery_green";
  const base = ctx.fallback
    ? { driver: "recovery_yellow" as const, recoveryZone: "yellow" as const, target: null }
    : {
        driver: lowEnergy ? ("recovery_yellow" as const) : rec.driver,
        recoveryZone: rec.facts.recoveryZone,
        target: rec.targetStrain,
      };
  const p = prescribeTraining({
    ...base,
    topSport28d: rec.facts.topSport28d ?? input.input.topSport28d,
    hrZones: t.hrZones,
    window,
    // Ngưỡng "đã đạt" của khung chiều theo thiết kế là cận dưới mục tiêu (xử lý ở `trainingWindow`).
    strainSoFar: null,
    focusZone: ctx.fallback ? null : (rec.facts.zoneGuidance?.focusZone ?? null),
    zoneGuidance: ctx.fallback ? null : (rec.facts.zoneGuidance ?? null),
  });
  return p === null ? null : applySafety(p, t.profile, t.age, t.hrZones);
}

/** Dòng vùng tim theo mục tiêu thể lực của bản sáng; không có ở bản lùi hay khi lý do là an toàn. */
function zoneGuidanceLine(ctx: Context): string | null {
  const g = ctx.rec.facts.zoneGuidance;
  if (g == null || ctx.fallback || ctx.rec.status !== "ready") return null;
  return zoneGuidanceTodayLine(g, ctx.rec.facts.checklist);
}

/** Lý do vùng của bản sáng khi không ở bản lùi và đã có Hồi phục; `null` khi không có. */
function guidanceReason(ctx: Context): string | null {
  const g = ctx.rec.facts.zoneGuidance;
  return g == null || ctx.fallback || ctx.rec.status !== "ready" ? null : g.reason;
}

/**
 * Buổi 4 × 4 (vẫn là vùng 5 sau lớp lọc an toàn): kết thúc trước giờ nên đi ngủ − 3 giờ để không ảnh hưởng giấc ngủ;
 * `null` khi chưa có giờ nên đi ngủ.
 */
function finishBefore(ctx: Context, safe: SafetyResult | null): string | null {
  const bedtime = ctx.rec.facts.bedtime;
  if (guidanceReason(ctx) !== "vo2max_due" || bedtime === null || safe?.prescription.intensity.zone !== 5) return null;
  return finishBeforeLine(bedtime);
}

/** Biohacking, buổi vùng 2: câu tự kiểm cường độ (bỏ khi buổi theo RPE đã kèm câu nói chuyện được). */
function talkTestLine(ctx: Context, safe: SafetyResult | null): string | null {
  const reason = guidanceReason(ctx);
  if (ctx.rec.facts.zoneGuidance?.goal !== "biohack" || (reason !== "base_deficit" && reason !== "balanced")) return null;
  const i = safe?.prescription.intensity;
  if (i === undefined || i.zone !== 2 || (i.mode === "rpe" && i.talkTest)) return null;
  return ZONE2_TALK_TEST;
}

/** Tuần còn ≤ 3 ngày mà chưa đủ buổi sức mạnh: nhắc số buổi còn thiếu (không thay buổi kê chính). */
function strengthLine(ctx: Context): string | null {
  const c = ctx.rec.facts.checklist;
  if (c == null || ctx.fallback || ctx.rec.status !== "ready" || HOLD_BACK_DRIVERS.has(ctx.rec.driver)) return null;
  const item = c.items.find((i) => i.code === "strength_sessions");
  if (item === undefined || item.met || daysLeftInWeek(ctx.input.date) > RECOMMEND.checklist.strengthReminderDaysLeft) return null;
  return strengthReminderLine(item.target - item.done);
}

/** Dòng phút cường độ tuần (§10.5); thai kỳ chỉ báo phần thiếu, không lập buổi bù (§10.9). */
function intensityLine(ctx: Context): string | null {
  const w = ctx.rec.facts.intensityWeek;
  if (w === null || w.remainingMin <= 0 || ctx.rec.status !== "ready") return null;
  if (HOLD_BACK_DRIVERS.has(ctx.rec.driver)) return intensityGoalItem(w.remainingMin, w.goalMin, { holdBack: true });
  if (ctx.pregnant) return intensityGoalItem(w.remainingMin, w.goalMin, { holdBack: false, sessions: null });
  return intensityGoalItem(w.remainingMin, w.goalMin, {
    holdBack: false,
    sessions: intensityMakeUp(w.remainingMin, daysLeftInWeek(ctx.input.date)),
  });
}

function targetFigure(ctx: Context, label = "Strain mục tiêu"): AdviceFigure[] {
  const target = ctx.target;
  if (target === null || ctx.under18) return [];
  const display = target.min === null || target.min >= target.max ? `≤ ${fmt1(target.max)}` : `${fmt1(target.min)}–${fmt1(target.max)}`;
  return [fig(label, target.max, "strain", display)];
}

function trainingSection(ctx: Context, safe: SafetyResult | null): AdviceSection {
  const { rec } = ctx;
  const main = safe ? safe.prescription.label : (rec.items.find((i) => i.kind === "training")?.text ?? ADVICE_COPY.noPrescription);
  const safetyLines = (safe?.extraLines ?? []).filter((l) => l.kind === "training").map((l) => l.text);
  // Biohacking đo bằng bảng kiểm liều tập nên dòng vùng tim, câu tự kiểm và nhắc sức mạnh đứng trước dòng phút cường độ.
  const biohack = rec.facts.checklist?.goal === "biohack";
  const optional = (
    biohack
      ? [zoneGuidanceLine(ctx), talkTestLine(ctx, safe), strengthLine(ctx), intensityLine(ctx)]
      : [intensityLine(ctx), zoneGuidanceLine(ctx), strengthLine(ctx)]
  ).filter((line): line is string => line !== null);
  const finish = finishBefore(ctx, safe);
  const lines = fitLines([main, ...safetyLines, ...(finish === null ? [] : [finish])], optional);

  const figures: AdviceFigure[] = [...anchorFigures(ctx)];
  if (!ctx.fallback && rec.facts.acwr !== null) figures.push(fig("Tải 7/28 ngày", rec.facts.acwr, "ratio", fmt2(rec.facts.acwr)));
  figures.push(...targetFigure(ctx));
  const w = rec.facts.intensityWeek;
  if (w !== null) figures.push(fig("Cường độ tuần", w.doneMin, "min", `${fmtInt(w.doneMin)}/${fmtInt(w.goalMin)} phút`));

  const text = ctx.seeDoctor
    ? ADVICE_COPY.reasons.seeDoctor
    : ctx.fallback
      ? ADVICE_COPY.reasons.fallback
      : rec.facts.energy?.low === true && rec.driver === "recovery_green"
        ? ADVICE_COPY.reasons.lowEnergy
        : ADVICE_COPY.reasons.driver[rec.driver];
  return section("training", lines, text, figures, ctx);
}

function nutritionSection(ctx: Context, safe: SafetyResult | null): AdviceSection {
  const { rec, input } = ctx;
  const water = rec.facts.waterMl;
  const lightDay = rec.driver === "illness" || rec.driver === "recovery_red";
  const lines: string[] = [];
  if (water !== null) lines.push(`Uống khoảng ${fmtInt(water)} ml nước`);
  if (lightDay) lines.push(ADVICE_COPY.nutrition.lightDay);
  else lines.push(ADVICE_COPY.nutrition.beforeSession, ADVICE_COPY.nutrition.afterSession);
  for (const l of safe?.extraLines ?? []) if (l.kind === "nutrition") lines.push(l.text);

  const figures: AdviceFigure[] = [];
  if (water !== null) figures.push(fig("Nước trong ngày", water, "ml", `${fmtInt(water)} ml`));
  if (water !== null && input.input.weightKg !== null) {
    figures.push(fig("Cân nặng", input.input.weightKg, "kg", `${fmt1(input.input.weightKg)} kg`));
    figures.push(fig("Mỗi kg", RECOMMEND.nutrition.waterMlPerKg, "ml", `${RECOMMEND.nutrition.waterMlPerKg} ml`));
  }
  const text = water !== null ? ADVICE_COPY.reasons.waterKnown : ADVICE_COPY.reasons.waterUnknown;
  return section("nutrition", fitLines(lines), text, figures, ctx);
}

function sleepSection(ctx: Context): AdviceSection {
  const { rec, input } = ctx;
  const items = rec.items.filter((i) => i.kind === "sleep").map((i) => i.text);
  const lines = items.length > 0 ? fitLines(items) : [ADVICE_COPY.sleepDefault];
  const figures: AdviceFigure[] = [];
  if (input.asleepMin !== null) figures.push(fig("Ngủ đêm qua", input.asleepMin, "min", fmtDuration(input.asleepMin)));
  if (input.input.sleepScore !== null) {
    const v = Math.round(input.input.sleepScore);
    figures.push(fig("Điểm Giấc ngủ", v, "point", `${v}`));
  }
  if (input.input.sleepNeedMin !== null) figures.push(fig("Nhu cầu ngủ", input.input.sleepNeedMin, "min", fmtDuration(input.input.sleepNeedMin)));
  const debt = rec.facts.sleepDebtMin;
  const consistency = rec.facts.sleepConsistency;
  if (debt !== null && debt > RECOMMEND.sleep.debtAboveMin) figures.push(fig("Nợ ngủ", debt, "min", fmtDuration(debt)));
  else if (consistency !== null) figures.push(fig("Độ đều", consistency, "point", `${fmtInt(consistency)}%`));
  if (rec.facts.bedtime !== null) figures.push(fig("Giờ nên đi ngủ", clockMinutes(rec.facts.bedtime), "clock", rec.facts.bedtime));

  const text =
    input.asleepMin === null && input.input.sleepScore === null
      ? ADVICE_COPY.reasons.sleepMissing
      : debt !== null && debt > RECOMMEND.sleep.debtAboveMin
        ? ADVICE_COPY.reasons.sleepDebt
        : consistency !== null && consistency < RECOMMEND.sleep.consistencyBelow
          ? ADVICE_COPY.reasons.sleepIrregular
          : ADVICE_COPY.reasons.sleepSteady;
  return section("sleep", lines, text, figures, ctx);
}

/** Dòng §10.6 mà `recommend()` xếp vào phần hồi phục nhưng thuộc phần Căng thẳng. */
function stressItemTexts(rec: Recommendation): { breathing: string | null; rest: string | null } {
  const at = rec.facts.stress?.breathingAt ?? null;
  const energy = rec.facts.energy;
  return {
    breathing: at === null ? null : STRESS_ENERGY_ITEMS.breathing(at),
    rest: energy?.low === true ? STRESS_ENERGY_ITEMS.rest(energy.at1400) : null,
  };
}

function lastReading(input: RecommendInput) {
  return input.recentReadings.find((r) => r.date === input.date) ?? null;
}

function recoverySection(ctx: Context): AdviceSection {
  const { rec, input } = ctx;
  const stress = stressItemTexts(rec);
  const items = rec.items
    .filter((i) => i.kind === "recovery" && i.text !== stress.breathing && i.text !== stress.rest)
    .map((i) => i.text);
  const zone = rec.facts.recoveryZone;
  const lines = items.length > 0 ? fitLines(items) : [ADVICE_COPY.recoveryDefault[zone ?? "none"]];

  const figures: AdviceFigure[] = [];
  const today = lastReading(input.input);
  // Cùng nền và cùng cách làm tròn (một chữ số) với ô HRV đêm và ô nhịp tim nghỉ của màn Hôm nay.
  const base1 = (v: number | null): number | null => (v === null ? null : Math.round(v * 10) / 10);
  const hrvBase = base1(input.tileBaselines.hrvMs);
  const rhrBase = base1(input.tileBaselines.restingHrBpm);
  if (today?.hrvMs != null) figures.push(fig("HRV đêm qua", Math.round(today.hrvMs), "ms", `${Math.round(today.hrvMs)} ms`));
  else if (ctx.fallback && input.lastKnown?.hrvMs != null) {
    const v = Math.round(input.lastKnown.hrvMs);
    figures.push(fig(`HRV gần nhất ${shortDate(input.lastKnown.date)}`, v, "ms", `${v} ms`));
  }
  if (hrvBase !== null) figures.push(fig("Nền HRV", hrvBase, "ms", `${fmt1(hrvBase)} ms`));
  if (today?.restingHrBpm != null) {
    const v = Math.round(today.restingHrBpm);
    figures.push(fig("Nhịp tim nghỉ", v, "bpm", `${v} bpm`));
  }
  if (rhrBase !== null) figures.push(fig("Nền nhịp nghỉ", rhrBase, "bpm", `${fmt1(rhrBase)} bpm`));
  const text =
    today?.hrvMs == null || hrvBase === null
      ? ADVICE_COPY.reasons.hrvMissing
      : today.hrvMs >= hrvBase
        ? ADVICE_COPY.reasons.hrvAbove
        : ADVICE_COPY.reasons.hrvBelow;
  return section("recovery", lines, text, figures, ctx);
}

function stressSection(ctx: Context): AdviceSection {
  const { rec, input } = ctx;
  const { breathing, rest } = stressItemTexts(rec);
  const facts = rec.facts.stress ?? null;
  const yesterday = facts?.yesterdayAvg ?? stressYesterdayAvg(input.input);
  const lines: string[] = [];
  if (breathing !== null) lines.push(breathing);
  if (rest !== null) lines.push(rest);
  if (lines.length === 0) lines.push(yesterday === null ? ADVICE_COPY.stressUnknown : ADVICE_COPY.stressCalm);

  const figures: AdviceFigure[] = [];
  if (yesterday !== null) figures.push(fig("Căng thẳng hôm qua", Math.round(yesterday), "level", fmtInt(yesterday)));
  if (facts?.avgThreshold != null) figures.push(fig("Ngưỡng 28 ngày", Math.round(facts.avgThreshold), "level", fmtInt(facts.avgThreshold)));
  if (breathing !== null && facts?.breathingAt) figures.push(fig("Giờ thở chậm", clockMinutes(facts.breathingAt), "clock", facts.breathingAt));
  if (rec.facts.energy) figures.push(fig("Năng lượng 14:00", rec.facts.energy.at1400, "level", fmtInt(rec.facts.energy.at1400)));
  const text =
    yesterday === null
      ? ADVICE_COPY.reasons.stressMissing
      : facts?.triggered
        ? ADVICE_COPY.reasons.stressHigh
        : ADVICE_COPY.reasons.stressNormal;
  return section("stress", lines, text, figures, ctx);
}

/** Căng thẳng trung bình hôm qua từ đầu vào khi luật thở chậm bị bỏ (nền còn đang học). */
function stressYesterdayAvg(input: RecommendInput): number | null {
  const [y, m, d] = input.date.split("-").map(Number) as [number, number, number];
  const yesterday = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
  return input.stressDays?.find((s) => s.date === yesterday)?.avg ?? null;
}

/** Tối đa 2 thói quen có chỉ số `clear`, xếp theo |Δ| chia ngưỡng của chỉ số rõ nhất (Spec §10.7). */
export function pickAdviceHabits(habits: readonly HabitImpact[]): HabitImpact[] {
  const scored = habits.flatMap((h) => {
    const metric = h.sentence === null ? null : strongestClearMetric(h.metrics);
    if (metric === null) return [];
    const m = h.metrics[metric];
    if (m.status !== "clear") return [];
    return [{ h, score: Math.abs(m.delta) / HABIT_IMPACT.thresholds[metric] }];
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, HABIT_IMPACT.maxInAdvice)
    .map((s) => s.h);
}

function habitsSection(ctx: Context): AdviceSection {
  const picked = pickAdviceHabits(ctx.input.habits);
  if (picked.length === 0) {
    const n = ctx.input.journalFilledDays;
    return section("habits", [ADVICE_COPY.habitsNone], ADVICE_COPY.reasons.habitsNone, [
      fig("Ngày đã ghi, 90 ngày", n, "day", `${n}`),
    ], ctx);
  }
  const figures: AdviceFigure[] = [];
  for (const h of picked) {
    const metric = strongestClearMetric(h.metrics)!;
    const m = h.metrics[metric];
    if (m.status !== "clear") continue;
    const unit = metric === "hrv" ? "ms" : "điểm";
    const label = `${h.name.slice(0, 12)}: ${HABIT_METRIC_LABELS[metric]}`;
    figures.push(fig(label, m.delta, metric === "hrv" ? "ms" : "point", signed(m.delta, `${fmtHabitNumber(m.delta)} ${unit}`)));
    figures.push(fig(`${h.name.slice(0, 12)}: số lần có`, m.withCount, "count", `${m.withCount}/${m.withCount + m.withoutCount}`));
  }
  return section("habits", picked.map((h) => h.sentence!), ADVICE_COPY.reasons.habitsClear, figures, ctx);
}

function morningSections(ctx: Context, safe: SafetyResult | null): AdviceSection[] {
  const sections: Record<AdviceSectionKind, AdviceSection> = {
    training: trainingSection(ctx, safe),
    nutrition: nutritionSection(ctx, safe),
    sleep: sleepSection(ctx),
    recovery: recoverySection(ctx),
    stress: stressSection(ctx),
    habits: habitsSection(ctx),
  };
  return ADVICE_SECTION_KINDS.map((kind) => sections[kind]);
}

/** Tên môn hay tên bài cho khối kê bài: không thời lượng, không cường độ. */
function labelled(p: TrainingPrescription): TrainingPrescription {
  return { ...p, label: activityName(p.sport, p.intensity.zone) };
}

interface TrainingWindowResult {
  section: AdviceSection;
  prescription: TrainingPrescription | null;
  headline: string;
}

function trainingWindow(ctx: Context, safe: SafetyResult | null): TrainingWindowResult {
  const { rec, input } = ctx;
  const soFar = input.training.strainSoFar;
  // Strain mục tiêu sau trần an toàn (thai kỳ, tim mạch); dưới 18 tuổi vẫn so bằng số này nhưng không hiện.
  const target = ctx.target;
  const threshold = target === null ? null : (target.min ?? target.max);
  const reached = soFar !== null && threshold !== null && soFar >= threshold;

  let prescription: TrainingPrescription | null = null;
  let lines: string[];
  if (safe === null) {
    lines = [ADVICE_COPY.noPrescription];
  } else if (reached) {
    const zones = hrZones(input.training.hrZones);
    const stretch = stretchSession(safe.prescription, zones);
    prescription = { ...stretch, strainSoFar: soFar };
    lines = fitLines([PRESCRIPTION_COPY.targetReached, ...safetyTrainingLines(safe)]);
  } else {
    prescription = { ...safe.prescription, strainSoFar: soFar };
    lines = fitLines([safe.prescription.label, ...safetyTrainingLines(safe)]);
  }

  const figures: AdviceFigure[] = [];
  if (soFar !== null) figures.push(fig("Strain đã đạt", soFar, "strain", fmt1(soFar)));
  if (!ctx.under18 && target !== null) {
    figures.push(...targetFigure(ctx));
    if (soFar !== null && !reached && threshold !== null) {
      const remaining = Math.round((threshold - soFar) * 10) / 10;
      figures.push(fig("Còn thiếu", remaining, "strain", fmt1(remaining)));
    }
  }
  const text = soFar === null ? ADVICE_COPY.reasons.trainingUnknown : reached ? ADVICE_COPY.reasons.trainingReached : ADVICE_COPY.reasons.trainingBelow;

  const copy = ADVICE_COPY.trainingWindow;
  const headline = ctx.seeDoctor
    ? rec.headline
    : reached
      ? copy.reachedHeadline
      : ctx.under18
        ? copy.under18Headline
        : soFar !== null && threshold !== null
          ? copy.remainingHeadline(threshold - soFar)
          : copy.noStrainHeadline;
  return {
    section: section("training", lines, text, figures, ctx, ADVICE_COPY.trainingTitle),
    prescription: prescription === null ? null : labelled(prescription),
    headline,
  };
}

const safetyTrainingLines = (safe: SafetyResult): string[] =>
  safe.extraLines.filter((l) => l.kind === "training").map((l) => l.text);

/** Tiêu đề tổng kết tối (docs/design/evening-summary.md mục 5). */
export function eveningHeadline(strain: number | null, target: { min: number | null; max: number } | null, isToday: boolean): string {
  if (strain === null) return isToday ? "Chưa có Strain hôm nay" : "Chưa có Strain ngày này";
  const v = fmt1(strain);
  if (target === null) return `Strain ${v}`;
  if (target.min !== null && strain < target.min) return `Strain ${v}, dưới mục tiêu ${fmt1(target.min)}`;
  if (strain > target.max) return `Strain ${v}, trên mục tiêu ${fmt1(target.max)}`;
  return target.min === null ? `Strain ${v}, trong mức tối đa ${fmt1(target.max)}` : `Strain ${v}, đúng mục tiêu`;
}

function eveningSummary(ctx: Context): { summary: EveningSummary; headline: string } {
  const { rec, input } = ctx;
  const e = input.evening ?? { strain: null, steps: null, stressAvg: null, energyNow: null, activities: [], journal: "missing" as const };
  const isToday = input.date === input.today;
  // Cùng mục tiêu đã qua trần an toàn như kê bài sáng: tổng kết không được thúc tập thêm quá trần.
  const target = ctx.under18 ? null : ctx.target;
  const bedtime = isToday ? rec.facts.bedtime : null;
  const activities = e.activities.map((a) => ({
    label: a.name?.trim() || capitalize(sportLabel(a.sport) ?? a.sport ?? "Hoạt động"),
    sport: a.sport,
    startTime: a.startTime,
    durationMin: Math.max(0, Math.round(a.durationMin)),
    strain: a.strain === null ? null : Math.round(a.strain * 10) / 10,
    hrZones: a.hrZones ?? null,
  }));

  const figures: AdviceFigure[] = [];
  if (e.strain !== null) figures.push(fig("Strain", e.strain, "strain", fmt1(e.strain)));
  figures.push(...targetFigure(ctx));
  if (e.steps !== null) figures.push(fig("Bước", e.steps, "steps", fmtInt(e.steps)));
  const w = rec.facts.intensityWeek;
  if (w !== null) {
    figures.push(fig("Cường độ tuần", w.doneMin, "min", `${fmtInt(w.doneMin)}/${fmtInt(w.goalMin)}`));
    figures.push(fig("Còn thiếu phút cường độ", w.remainingMin, "min", `${fmtInt(w.remainingMin)} phút`));
  }
  if (e.stressAvg !== null) figures.push(fig("Căng thẳng trung bình", Math.round(e.stressAvg), "level", fmtInt(e.stressAvg)));
  if (e.energyNow !== null) figures.push(fig("Năng lượng (Kinetiq)", Math.round(e.energyNow), "level", fmtInt(e.energyNow)));
  // Số của từng buổi tập nằm ở `activities` (giờ, thời lượng, Strain), không lặp thành chip.
  if (bedtime !== null) {
    figures.push(fig("Giờ nên đi ngủ", clockMinutes(bedtime), "clock", bedtime));
    if (input.input.sleepNeedMin !== null) figures.push(fig("Nhu cầu ngủ", input.input.sleepNeedMin, "min", fmtDuration(input.input.sleepNeedMin)));
  }

  const summary: EveningSummary = {
    strain: { value: e.strain === null ? null : Math.round(e.strain * 10) / 10, target },
    steps: e.steps === null ? null : Math.round(e.steps),
    intensityWeek: w,
    hrZones: e.hrZones ?? null,
    stressAvg: e.stressAvg === null ? null : Math.round(e.stressAvg),
    energyNow: e.energyNow === null ? null : Math.round(e.energyNow),
    activities,
    journal: e.journal,
    bedtime,
    figures,
  };
  return { summary, headline: ctx.seeDoctor ? rec.headline : eveningHeadline(summary.strain.value, target, isToday) };
}

/**
 * `DayAdvice` bản luật cho một ngày ở một khung giờ (Spec §10.8). Kết quả qua `DayAdviceSchema` trước khi trả;
 * lệch hợp đồng thì ném lỗi thay vì trả lời khuyên sai.
 */
export function buildAdvice(input: BuildAdviceInput): DayAdvice {
  const rec = input.recommendation;
  const seeDoctor = rec.facts.alerts.some((a) => (SEE_DOCTOR_ALERT_CODES as readonly string[]).includes(a.code));
  const fallback = rec.status === "insufficient_data" && input.lastKnown !== null;
  const window = input.window;
  const target = fallback ? null : capStrainTarget(rec.targetStrain, input.training.profile);
  const safe =
    window === "evening" ? null : safePrescription({ input, rec, under18: false, pregnant: false, seeDoctor, fallback, target }, window);
  const applied: SafetyApplied[] = safe?.applied ?? [];
  const ctx: Context = {
    input,
    rec,
    under18: (input.training.age !== null && input.training.age < SAFETY.adultAge) || applied.some((a) => a.code === "under_18"),
    pregnant: applied.some((a) => a.code === "pregnancy"),
    seeDoctor,
    fallback,
    target,
  };

  let headline = fallback && !seeDoctor ? ADVICE_COPY.fallbackHeadline : rec.headline;
  let sections: AdviceSection[] = [];
  let prescription: TrainingPrescription | null = null;
  let summary: EveningSummary | null = null;
  if (window === "morning") {
    sections = morningSections(ctx, safe);
    prescription = safe === null ? null : labelled({ ...safe.prescription, strainSoFar: null });
  } else if (window === "training") {
    const t = trainingWindow(ctx, safe);
    sections = [t.section];
    prescription = t.prescription;
    headline = t.headline;
  } else {
    const e = eveningSummary(ctx);
    summary = e.summary;
    headline = e.headline;
  }

  return DayAdviceSchema.parse({
    date: input.date,
    window,
    availableWindows: [...input.availableWindows],
    source: "rules",
    generatedAt: input.generatedAt,
    algoVersion: input.algoVersion,
    headline,
    alerts: rec.facts.alerts,
    safety: window === "evening" ? [] : applied,
    sections,
    prescription,
    summary,
  });
}
