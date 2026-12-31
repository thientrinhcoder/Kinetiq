import { z } from "zod";
import { INJURY_AREAS } from "./agent-profile.js";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { Vo2TrendSchema } from "./training-status.js";

// Lời khuyên theo khung giờ của màn Hôm nay (trường `advice` của `GET /api/today`, Spec §10.8): buổi sáng sáu phần,
// buổi chiều chỉ phần tập luyện, buổi tối tổng kết ngày. Số đo của người dùng do công thức tính và nằm trong `figures`;
// phần AI viết (nhận định, buổi tập, lưu ý) nằm trong `insight`, chữ không đạt bộ kiểm thì bị loại và dùng bản luật. Tệp này cũng giữ mã cảnh báo §9 và tuần
// phút cường độ vì `today.ts` import tệp này (đặt ngược lại sẽ thành import vòng).

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ phải có dạng HH:mm");

/** Strain 0–21, một chữ số thập phân. */
const strainValue = z
  .number()
  .min(0)
  .max(21)
  .refine((v) => Math.round(v * 10) / 10 === v, { message: "Strain chỉ có một chữ số thập phân" });

/**
 * Mã cảnh báo lệch nền (Spec §9). `rhr_very_high` (nhịp tim nghỉ ≥ μ + 10 ba ngày liền) và `spo2_low` (SpO2 khi
 * ngủ dưới 90% hai đêm liền) là mức "khuyên đi khám"; thêm giá trị là tương thích ngược với phản hồi cũ.
 */
export const RECOMMENDATION_ALERT_CODES = [
  "illness",
  "hrv_low_streak",
  "rhr_high_streak",
  "resp_high",
  "rhr_very_high",
  "spo2_low",
] as const;
export const RecommendationAlertCodeSchema = z.enum(RECOMMENDATION_ALERT_CODES).meta({ id: "RecommendationAlertCode" });
export type RecommendationAlertCode = z.infer<typeof RecommendationAlertCodeSchema>;

/** Mã mức "khuyên đi khám": luôn đứng đầu lời khuyên, lời chỉ nói "nên kiểm tra với bác sĩ", không nêu bệnh. */
export const SEE_DOCTOR_ALERT_CODES = ["rhr_very_high", "spo2_low"] as const satisfies readonly RecommendationAlertCode[];

/** Mã sinh cảnh báo chủ động mỗi sáng: khuyên đi khám và dấu hiệu ốm. */
export const PROACTIVE_ALERT_CODES = ["illness", ...SEE_DOCTOR_ALERT_CODES] as const satisfies readonly RecommendationAlertCode[];
export const ProactiveAlertCodeSchema = z.enum(PROACTIVE_ALERT_CODES).meta({ id: "ProactiveAlertCode" });
export type ProactiveAlertCode = z.infer<typeof ProactiveAlertCodeSchema>;

/**
 * Cảnh báo đang bật (Spec §9) kèm chuỗi số đã kích hoạt, ví dụ HRV `[58, 52, 49]` hoặc SpO2 `[89, 88]`; dấu hiệu
 * ốm không có chuỗi. `pct` là phần trăm (SpO2).
 */
export const RecommendationAlertSchema = z
  .object({
    code: RecommendationAlertCodeSchema,
    series: z.array(z.number()),
    unit: z.enum(["ms", "bpm", "brpm", "pct"]).nullable(),
    /** Nền cá nhân cùng đơn vị với `series` (HRV theo ms, không phải ln); `null` với dấu hiệu ốm và SpO2. */
    baseline: z.number().nullable(),
    /** Số dấu hiệu lệch nền cùng ngày của `illness` (2–4); vắng ở mã khác và ở phản hồi cũ. */
    signCount: z.number().int().min(2).max(4).optional(),
  })
  .meta({ id: "RecommendationAlert" });
export type RecommendationAlert = z.infer<typeof RecommendationAlertSchema>;

/** Mục tiêu phút cường độ tuần khi người dùng chưa đặt trong hồ sơ: mức tối thiểu của WHO (150 phút/tuần). */
export const DEFAULT_WEEKLY_INTENSITY_GOAL_MIN = 150;

/**
 * Phút theo vùng nhịp tim 1–5, làm tròn từ tổng số giây vùng Garmin ghi cho các buổi tập (`activities.hr_zone_*_seconds`).
 * Ví dụ `{ z1: 42, z2: 118, z3: 35, z4: 12, z5: 4 }`.
 */
export const HrZoneMinutesSchema = z
  .object({
    z1: z.number().int().nonnegative(),
    z2: z.number().int().nonnegative(),
    z3: z.number().int().nonnegative(),
    z4: z.number().int().nonnegative(),
    z5: z.number().int().nonnegative(),
  })
  .strict()
  .meta({ id: "HrZoneMinutes" });
export type HrZoneMinutes = z.infer<typeof HrZoneMinutesSchema>;

/**
 * Mục tiêu thể lực người dùng chọn trong hồ sơ: `maintain` Duy trì, `improve` Tăng cường, `biohack` Biohacking. Quyết
 * định phân bố vùng tim mục tiêu của tuần (`ZoneGuidance.targetPct`).
 */
export const TRAINING_GOALS = ["maintain", "improve", "biohack"] as const;
export const TrainingGoalSchema = z.enum(TRAINING_GOALS).meta({ id: "TrainingGoal" });
export type TrainingGoal = z.infer<typeof TrainingGoalSchema>;
export const DEFAULT_TRAINING_GOAL: TrainingGoal = "maintain";

/**
 * Phút cường độ tuần (Spec §10.5): `doneMin` = round(Σ giây ở vùng 2–5 của các buổi tập từ Thứ Hai tới hết ngày đang
 * xem / 60), mỗi phút tính một lần; `goalMin` là mục tiêu trong hồ sơ (chưa đặt thì 150); `remainingMin = max(0,
 * goalMin − doneMin)`. `zones` là phút từng vùng 1–5 của cùng các buổi (vắng ở dữ liệu cũ tính theo Garmin).
 */
export const IntensityWeekSchema = z
  .object({
    /** Thứ Hai đầu tuần chứa ngày đang xem. */
    weekStart: LocalDateSchema,
    goalMin: z.number().int().positive(),
    doneMin: z.number().int().nonnegative(),
    remainingMin: z.number().int().nonnegative(),
    zones: HrZoneMinutesSchema.optional(),
  })
  .refine((w) => w.remainingMin === Math.max(0, w.goalMin - w.doneMin), {
    message: "remainingMin phải bằng max(0, goalMin − doneMin)",
    path: ["remainingMin"],
  })
  .meta({ id: "IntensityWeek" });
export type IntensityWeek = z.infer<typeof IntensityWeekSchema>;

/** Ba khung giờ Việt Nam: sáng 07:00–15:59, bài tập 16:00–20:59, tổng kết 21:00–06:59 sáng hôm sau. */
export const ADVICE_WINDOWS = ["morning", "training", "evening"] as const;
export const AdviceWindowSchema = z.enum(ADVICE_WINDOWS).meta({ id: "AdviceWindow" });
export type AdviceWindow = z.infer<typeof AdviceWindowSchema>;

/**
 * Giờ bắt đầu (giờ Việt Nam) của từng khung trong ngày đang xem. `evening` kéo tới 06:59 sáng hôm sau: trước 07:00
 * màn Hôm nay vẫn hiện tổng kết của hôm qua.
 */
export const ADVICE_WINDOW_STARTS: Record<AdviceWindow, string> = { morning: "07:00", training: "16:00", evening: "21:00" };

/** Sáu phần của bản sáng, đúng thứ tự hiển thị: Hoạt động, Dinh dưỡng và nước, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen. */
export const ADVICE_SECTION_KINDS = ["training", "nutrition", "sleep", "recovery", "stress", "habits"] as const;
export const AdviceSectionKindSchema = z.enum(ADVICE_SECTION_KINDS).meta({ id: "AdviceSectionKind" });
export type AdviceSectionKind = z.infer<typeof AdviceSectionKindSchema>;

/**
 * Một số đứng sau lời khuyên. `value` là số do công thức tính (lấy từ `facts` hoặc đầu vào), `display` là cách hiện
 * theo định dạng Việt Nam, ví dụ `{ label: "HRV đêm qua", value: 58, unit: "ms", display: "58 ms" }` hoặc
 * `{ label: "Thời gian ngủ", value: 432, unit: "min", display: "7g12p" }`. Bộ kiểm số so mọi số trong chữ với đây.
 */
export const AdviceFigureSchema = z
  .object({
    label: z.string().min(1),
    value: z.number(),
    unit: z.string().min(1).nullable(),
    display: z.string().min(1),
  })
  .strict()
  .meta({ id: "AdviceFigure" });
export type AdviceFigure = z.infer<typeof AdviceFigureSchema>;

/** Một phần của lời khuyên: 1–4 dòng việc nên làm và lý do kèm ít nhất một số. */
export const AdviceSectionSchema = z
  .object({
    kind: AdviceSectionKindSchema,
    title: z.string().min(1),
    lines: z.array(z.string().min(1)).min(1).max(4),
    reason: z
      .object({
        text: z.string().min(1),
        figures: z.array(AdviceFigureSchema).min(1),
      })
      .strict(),
  })
  .strict()
  .meta({ id: "AdviceSection" });
export type AdviceSection = z.infer<typeof AdviceSectionSchema>;

const zone = z.number().int().min(1).max(5);

/**
 * Lý do chọn vùng: an toàn trước (`recovery`, `load_high`, `yellow`), rồi nhóm vùng thiếu nhiều nhất so với mục tiêu.
 * `build_load` (Tăng cường): tải 7/28 ngày dưới 0,8 nên tập buổi vùng 2 dài hơn để kéo tải lên. `vo2max_due`
 * (Biohacking): tuần chưa có buổi VO2max nên hôm nay tập 4 × 4 phút vùng 5. Với Biohacking, `base_deficit` nghĩa là
 * phút vùng 2 hay số buổi vùng 2 dài của tuần chưa đạt bảng kiểm, `balanced` là bảng kiểm vùng 2 và VO2max đã đạt.
 */
export const ZONE_GUIDANCE_REASONS = [
  "recovery",
  "load_high",
  "yellow",
  "base_deficit",
  "tempo_deficit",
  "hard_deficit",
  "balanced",
  "vo2max_due",
  "build_load",
] as const;
export const ZoneGuidanceReasonSchema = z.enum(ZONE_GUIDANCE_REASONS).meta({ id: "ZoneGuidanceReason" });
export type ZoneGuidanceReason = z.infer<typeof ZoneGuidanceReasonSchema>;

const pct = z.number().int().min(0).max(100);

/** Tỷ lệ phút tập theo nhóm vùng, phần trăm nguyên: `easy` vùng 1–2, `tempo` vùng 3, `hard` vùng 4–5. */
export const ZoneSharePctSchema = z.object({ easy: pct, tempo: pct, hard: pct }).strict().meta({ id: "ZoneSharePct" });
export type ZoneSharePct = z.infer<typeof ZoneSharePctSchema>;

/**
 * Khuyến nghị vùng tim theo mục tiêu thể lực: `targetPct` là phân bố mục tiêu của `goal`, `actualPct` là phân bố đã
 * tập trong tuần (`null` khi tuần chưa có phút nào), `focusZone` là vùng nên tập (hôm nay ở bản sáng, tuần sau ở tổng
 * kết tuần). `reason` là mã; chữ do lớp copy dựng.
 */
export const ZoneGuidanceSchema = z
  .object({
    goal: TrainingGoalSchema,
    targetPct: ZoneSharePctSchema,
    actualPct: ZoneSharePctSchema.nullable(),
    focusZone: zone,
    reason: ZoneGuidanceReasonSchema,
  })
  .strict()
  .meta({ id: "ZoneGuidance" });
export type ZoneGuidance = z.infer<typeof ZoneGuidanceSchema>;

/**
 * Mục của bảng kiểm liều tập tuần, đúng thứ tự hiển thị. Duy trì và Tăng cường: `intensity_minutes` (phút vùng 2–5 so với
 * mục tiêu phút tuần) và `strength_sessions`. Biohacking: `zone2_minutes` (phút vùng 2 của Garmin), `zone2_long_sessions`
 * (buổi ≥ 45 phút có ≥ 50% thời lượng ở vùng 2), `vo2max_sessions` (buổi có ≥ 10 phút vùng 5), `strength_sessions` (buổi
 * môn sức mạnh) và `hard_late_sessions` (buổi có ≥ 10 phút vùng 4–5 kết thúc chưa tới 3 giờ trước giấc ngủ chính đêm đó).
 */
export const TRAINING_CHECKLIST_CODES = [
  "intensity_minutes",
  "zone2_minutes",
  "zone2_long_sessions",
  "vo2max_sessions",
  "strength_sessions",
  "hard_late_sessions",
] as const;
export const TrainingChecklistCodeSchema = z.enum(TRAINING_CHECKLIST_CODES).meta({ id: "TrainingChecklistCode" });
export type TrainingChecklistCode = z.infer<typeof TrainingChecklistCodeSchema>;

/** Các mục của bảng kiểm theo mục tiêu thể lực, đúng thứ tự trong `TrainingChecklist.items`. */
export const TRAINING_CHECKLIST_ITEMS: Record<TrainingGoal, readonly TrainingChecklistCode[]> = {
  maintain: ["intensity_minutes", "strength_sessions"],
  improve: ["intensity_minutes", "strength_sessions"],
  biohack: ["zone2_minutes", "zone2_long_sessions", "vo2max_sessions", "strength_sessions", "hard_late_sessions"],
};

/** Mục đếm theo phút (`min`); các mục còn lại đếm theo buổi (`session`). */
const MINUTE_CHECKLIST_CODES: ReadonlySet<TrainingChecklistCode> = new Set(["intensity_minutes", "zone2_minutes"]);
/** Mục là giới hạn trên (đạt khi `done ≤ target`); các mục còn lại đạt khi `done ≥ target`. */
const CEILING_CHECKLIST_CODES: ReadonlySet<TrainingChecklistCode> = new Set(["hard_late_sessions"]);

/** Đơn vị của mục bảng kiểm. */
export const trainingChecklistUnit = (code: TrainingChecklistCode): "min" | "session" =>
  MINUTE_CHECKLIST_CODES.has(code) ? "min" : "session";

/** Mục đã đạt chưa: `hard_late_sessions` đạt khi không vượt mục tiêu (0 buổi), mục khác khi đủ mục tiêu. */
export const trainingChecklistMet = (code: TrainingChecklistCode, done: number, target: number): boolean =>
  CEILING_CHECKLIST_CODES.has(code) ? done <= target : done >= target;

/** Một mục bảng kiểm, ví dụ `{ code: "zone2_minutes", done: 54, target: 180, unit: "min", met: false }`. */
export const TrainingChecklistItemSchema = z
  .object({
    code: TrainingChecklistCodeSchema,
    done: z.number().int().nonnegative(),
    target: z.number().int().nonnegative(),
    unit: z.enum(["min", "session"]),
    met: z.boolean(),
  })
  .strict()
  .superRefine((item, ctx) => {
    if (item.unit !== trainingChecklistUnit(item.code)) {
      ctx.addIssue({ code: "custom", path: ["unit"], message: `unit của ${item.code} phải là ${trainingChecklistUnit(item.code)}` });
    }
    if (item.met !== trainingChecklistMet(item.code, item.done, item.target)) {
      ctx.addIssue({ code: "custom", path: ["met"], message: "met không khớp done và target" });
    }
  })
  .meta({ id: "TrainingChecklistItem" });
export type TrainingChecklistItem = z.infer<typeof TrainingChecklistItemSchema>;

/**
 * Bảng kiểm liều tập của tuần Thứ Hai–Chủ nhật chứa ngày đang xem, tính tới hết ngày đó (tổng kết tuần: tới Chủ nhật).
 * `items` theo `TRAINING_CHECKLIST_ITEMS[goal]`. `vo2max.value` là VO2 max Garmin gần nhất trong 28 ngày tới ngày xem
 * (`null` khi không có), `trend` là xu hướng 28 ngày như trạng thái tập luyện (Spec §19.1).
 */
export const TrainingChecklistSchema = z
  .object({
    goal: TrainingGoalSchema,
    weekStart: LocalDateSchema,
    items: z.array(TrainingChecklistItemSchema),
    vo2max: z.object({ value: z.number().positive().nullable(), trend: Vo2TrendSchema }).strict(),
  })
  .strict()
  .superRefine((c, ctx) => {
    const expected = TRAINING_CHECKLIST_ITEMS[c.goal];
    if (c.items.length !== expected.length || c.items.some((item, i) => item.code !== expected[i])) {
      ctx.addIssue({ code: "custom", path: ["items"], message: `items của ${c.goal} phải là ${expected.join(", ")} theo đúng thứ tự` });
    }
  })
  .meta({ id: "TrainingChecklist" });
export type TrainingChecklist = z.infer<typeof TrainingChecklistSchema>;

const orderedRange = (bound: z.ZodNumber) =>
  z
    .object({ min: bound, max: bound })
    .strict()
    .refine((r) => r.min <= r.max, { message: "min phải không lớn hơn max", path: ["min"] });

/**
 * Cường độ của buổi kê: `hr` là vùng nhịp tim kèm khoảng nhịp/phút (Spec §8); `rpe` là thang gắng sức Borg CR10
 * 0–10 khi hồ sơ có thuốc ảnh hưởng nhịp tim, không có nhịp/phút. `talkTest` bật khi RPE ≤ 4 ("vẫn nói chuyện được
 * thành câu").
 */
export const TrainingIntensitySchema = z
  .discriminatedUnion("mode", [
    z
      .object({ mode: z.literal("hr"), zone, bpm: orderedRange(z.number().int().positive()) })
      .strict(),
    z
      .object({
        mode: z.literal("rpe"),
        zone,
        rpe: orderedRange(z.number().int().min(0).max(10)),
        talkTest: z.boolean(),
      })
      .strict(),
  ])
  .meta({ id: "TrainingIntensity" });
export type TrainingIntensity = z.infer<typeof TrainingIntensitySchema>;

/**
 * Buổi tập được kê, ví dụ `Đạp xe 40–50 phút vùng 2 (118–135 nhịp/phút), Strain mục tiêu 10–13`. `sport` là mã môn
 * của nguồn (`cycling`), `null` khi kê bài chung như giãn cơ. `targetStrain` null khi dưới 18 tuổi (không nêu số);
 * `min` null khi chỉ có trần. `strainSoFar` chỉ có ở khung `training`: Strain đã đạt từ sáng tới lúc xem.
 */
export const TrainingPrescriptionSchema = z
  .object({
    sport: z.string().min(1).nullable(),
    label: z.string().min(1),
    durationMin: orderedRange(z.number().int().positive()),
    intensity: TrainingIntensitySchema,
    targetStrain: z
      .object({ min: strainValue.nullable(), max: strainValue })
      .strict()
      .refine((t) => t.min === null || t.min <= t.max, { message: "min phải không lớn hơn max", path: ["min"] })
      .nullable(),
    strainSoFar: strainValue.nullable(),
  })
  .strict()
  .meta({ id: "TrainingPrescription" });
export type TrainingPrescription = z.infer<typeof TrainingPrescriptionSchema>;

/** Mã quy tắc an toàn (Spec §10.9), mỗi vùng chấn thương một mã `injury_<vùng>`. */
export const SAFETY_RULE_CODES = [
  "hr_medication",
  "condition_cardio",
  "condition_diabetes",
  "condition_asthma",
  "pregnancy",
  "under_18",
  ...INJURY_AREAS.map((area) => `injury_${area}` as const),
] as const;
export const SafetyRuleCodeSchema = z.enum(SAFETY_RULE_CODES).meta({ id: "SafetyRuleCode" });
export type SafetyRuleCode = z.infer<typeof SafetyRuleCodeSchema>;

/** Quy tắc an toàn đã áp lên lời khuyên, kèm ghi chú hiển thị (không tên thuốc, không liều, không chẩn đoán). */
export const SafetyAppliedSchema = z
  .object({ code: SafetyRuleCodeSchema, note: z.string().min(1) })
  .strict()
  .meta({ id: "SafetyApplied" });
export type SafetyApplied = z.infer<typeof SafetyAppliedSchema>;

/** `filled`: đã ghi nhật ký ngày đó; `skipped`: đã bỏ qua; `missing`: chưa ghi. */
export const EveningJournalStateSchema = z.enum(["filled", "skipped", "missing"]).meta({ id: "EveningJournalState" });

/**
 * Tổng kết ngày của khung `evening`: Strain so với mục tiêu, bước, phút cường độ tuần, Căng thẳng trung bình, Năng
 * lượng hiện tại, hoạt động, trạng thái nhật ký và giờ nên đi ngủ tối nay. Số thiếu là `null`. `figures` là mọi số
 * mà chữ tổng kết được phép nhắc.
 */
export const EveningSummarySchema = z
  .object({
    strain: z
      .object({
        value: strainValue.nullable(),
        target: z
          .object({ min: strainValue.nullable(), max: strainValue })
          .strict()
          .refine((t) => t.min === null || t.min <= t.max, { message: "min phải không lớn hơn max", path: ["min"] })
          .nullable(),
      })
      .strict(),
    steps: z.number().int().nonnegative().nullable(),
    intensityWeek: IntensityWeekSchema.nullable(),
    stressAvg: z.number().min(0).max(100).nullable(),
    energyNow: z.number().min(0).max(100).nullable(),
    /**
     * Phút theo vùng tim của mọi buổi tập trong ngày; `null` khi ngày không có buổi nào có số vùng tim, vắng ở tổng
     * kết dựng trước khi có trường này.
     */
    hrZones: HrZoneMinutesSchema.nullable().optional(),
    /**
     * Buổi tập trong ngày, sắp theo giờ bắt đầu: `label` là tên buổi (tên Garmin, không có thì tên môn), `sport` là
     * mã môn của nguồn (`strength_training`, `null` khi nguồn không ghi), `startTime` là giờ bắt đầu `HH:mm` giờ Việt Nam.
     * `hrZones` là phút theo vùng tim của buổi (`null` khi nguồn không ghi, vắng ở dữ liệu cũ).
     */
    activities: z.array(
      z
        .object({
          label: z.string().min(1),
          sport: z.string().min(1).nullable(),
          startTime: clockTime,
          durationMin: z.number().nonnegative(),
          strain: strainValue.nullable(),
          hrZones: HrZoneMinutesSchema.nullable().optional(),
        })
        .strict(),
    ),
    journal: EveningJournalStateSchema,
    bedtime: clockTime.nullable(),
    figures: z.array(AdviceFigureSchema),
  })
  .strict()
  .meta({ id: "EveningSummary" });
export type EveningSummary = z.infer<typeof EveningSummarySchema>;

/** `rules`: chữ dựng bằng luật; `llm`: mô hình viết lời từ cùng số và đã qua bộ kiểm số. */
export const AdviceSourceSchema = z.enum(["rules", "llm"]).meta({ id: "AdviceSource" });
export type AdviceSource = z.infer<typeof AdviceSourceSchema>;

/**
 * Buổi tập do AI soạn, thay cho kê bài của luật khi có. AI chọn môn, vùng, thời lượng và các bước; nhịp/phút hay mức gắng
 * sức do công thức tính từ vùng. `prescription` là `null` khi AI khuyên nghỉ hẳn. Buổi vượt giới hạn của hồ sơ an toàn
 * không bao giờ tới đây.
 */
export const AiWorkoutSchema = z
  .object({
    prescription: TrainingPrescriptionSchema.nullable(),
    /** Các bước theo thứ tự: khởi động, phần chính, thả lỏng. */
    steps: z.array(z.string().min(1).max(200)).min(1).max(6),
    /** Vì sao chọn buổi này. */
    reason: z.string().min(1).max(300),
  })
  .strict()
  .meta({ id: "AiWorkout" });
export type AiWorkout = z.infer<typeof AiWorkoutSchema>;

/** Phần do AI viết cho một khung: nhận định, việc nên làm, buổi tập và lưu ý an toàn. */
export const AdviceInsightSchema = z
  .object({
    /** Hai đến bốn câu nhận định. */
    text: z.string().min(1).max(700),
    /** Việc nên làm, mỗi dòng một việc. */
    actions: z.array(z.string().min(1).max(200)).max(4),
    /** Buổi tập AI soạn cho khung sáng và chiều; vắng ở khung tối và ở bản lưu cũ. */
    workout: AiWorkoutSchema.optional(),
    /** Lưu ý an toàn AI viết thêm; cảnh báo từ số đo (`alerts`, `safety`) vẫn đứng riêng và luôn hiện. */
    warnings: z.array(z.string().min(1).max(240)).max(3).optional(),
    /** Số ngày lịch sử đã đọc; 0 khi người dùng chưa cho đọc lịch sử. */
    historyDays: z.number().int().nonnegative(),
    /** Lúc viết, người dùng có cho đọc các ngày trước không; vắng ở bản lưu cũ. `historyDays` vẫn 0 khi chưa đủ ngày. */
    historyAllowed: z.boolean().optional(),
    provider: z.string().min(1),
    model: z.string().min(1),
  })
  .strict()
  .meta({ id: "AdviceInsight" });
export type AdviceInsight = z.infer<typeof AdviceInsightSchema>;

/** Nhận định có thể dẫn số của các ngày trước: phải bỏ khi người dùng rút quyền đọc lịch sử. */
export const insightUsesHistory = (insight: Pick<AdviceInsight, "historyDays" | "historyAllowed">): boolean =>
  insight.historyAllowed ?? insight.historyDays > 0;

/**
 * Tình trạng nhận định AI của lời khuyên đang trả, để màn hình biết có nên gọi `POST /api/me/ai/advice` không:
 * - `ready`: đang là bản AI còn khớp số hiện tại (`source = 'llm'`, có `insight`); không cần gọi.
 * - `available`: đang là bản luật, xin được bản AI ngay. Đây là giá trị duy nhất mà màn hình được tự gọi.
 * - `consent_required`: người dùng chưa cho phép dùng AI (hoặc thông báo dữ liệu đã đổi phiên bản).
 * - `not_configured`: đã cho phép nhưng chưa có khoá riêng và máy chủ không có khoá mặc định.
 * - `quota`: đã hết lượt nhận định của hôm nay.
 * - `error`: khoá riêng hỏng hay hết tiền, hoặc lần viết gần nhất với đúng số này bị loại. Chỉ gọi lại khi người dùng
 *   bấm thử lại; bản luật vẫn dùng được.
 * Sau `force`, `quota` và `error` có thể đi cùng `insight` cũ còn dùng được: hiện nhận định cũ kèm lý do chưa viết lại được.
 * Số đổi đáng kể thì `insight` cũ không còn trong phản hồi và giá trị về `available`.
 * Vắng khi không xin được bản AI cho lời khuyên này: ngày đã qua, khung đã qua trong ngày, hay phản hồi cũ.
 */
export const ADVICE_AI_STATUSES = ["ready", "available", "consent_required", "not_configured", "quota", "error"] as const;
export const AdviceAiStatusSchema = z.enum(ADVICE_AI_STATUSES).meta({ id: "AdviceAiStatus" });
export type AdviceAiStatus = z.infer<typeof AdviceAiStatusSchema>;

/**
 * Lời khuyên của một ngày ở một khung giờ. `availableWindows` là các khung xem được (khung chưa tới bị khoá; ngày
 * đã qua chỉ có `evening`). Ràng buộc theo khung:
 * - `morning`: đủ sáu phần theo `ADVICE_SECTION_KINDS`, `summary` null;
 * - `training`: đúng một phần `training`, `summary` null;
 * - `evening`: không có phần nào, không kê bài, `summary` khác null.
 * `prescription.strainSoFar` chỉ có ở khung `training`.
 */
export const DayAdviceSchema = z
  .object({
    date: LocalDateSchema,
    window: AdviceWindowSchema,
    availableWindows: z.array(AdviceWindowSchema).min(1),
    source: AdviceSourceSchema,
    generatedAt: IsoDateTimeSchema,
    algoVersion: z.string().min(1),
    headline: z.string().min(1),
    alerts: z.array(RecommendationAlertSchema),
    safety: z.array(SafetyAppliedSchema),
    sections: z.array(AdviceSectionSchema),
    prescription: TrainingPrescriptionSchema.nullable(),
    summary: EveningSummarySchema.nullable(),
    /** Nhận định của AI từ số hôm nay và lịch sử; vắng khi là bản luật. Mọi khung đều có thể có. */
    insight: AdviceInsightSchema.optional(),
    /** Tính lúc đọc, không bao giờ lưu cùng lời khuyên. */
    aiStatus: AdviceAiStatusSchema.optional(),
  })
  .strict()
  .superRefine((advice, ctx) => {
    const kinds = advice.sections.map((section) => section.kind);
    const issue = (path: PropertyKey[], message: string) => ctx.addIssue({ code: "custom", path, message });

    if (new Set(advice.availableWindows).size !== advice.availableWindows.length) {
      issue(["availableWindows"], "availableWindows bị trùng");
    }
    if (!advice.availableWindows.includes(advice.window)) {
      issue(["availableWindows"], "availableWindows phải chứa khung đang xem");
    }
    switch (advice.window) {
      case "morning":
        if (kinds.length !== ADVICE_SECTION_KINDS.length || kinds.some((kind, i) => kind !== ADVICE_SECTION_KINDS[i])) {
          issue(["sections"], "khung morning cần đủ sáu phần theo thứ tự Hoạt động, Dinh dưỡng, Giấc ngủ, Hồi phục, Căng thẳng, Thói quen");
        }
        if (advice.summary !== null) issue(["summary"], "chỉ khung evening có summary");
        break;
      case "training":
        if (kinds.length !== 1 || kinds[0] !== "training") issue(["sections"], "khung training chỉ có một phần training");
        if (advice.summary !== null) issue(["summary"], "chỉ khung evening có summary");
        break;
      case "evening":
        if (kinds.length !== 0) issue(["sections"], "khung evening không có phần nào");
        if (advice.summary === null) issue(["summary"], "khung evening cần summary");
        if (advice.prescription !== null) issue(["prescription"], "khung evening không kê bài");
        break;
    }
    if (advice.window !== "training" && advice.prescription !== null && advice.prescription.strainSoFar !== null) {
      issue(["prescription", "strainSoFar"], "strainSoFar chỉ có ở khung training");
    }
  })
  .meta({ id: "DayAdvice" });
export type DayAdvice = z.infer<typeof DayAdviceSchema>;

/**
 * Cảnh báo chủ động của một ngày (bảng `proactive_alerts`): sinh mỗi sáng khi có mã khuyên đi khám hoặc dấu hiệu
 * ốm, mỗi (ngày, mã) một dòng. `messageText` là chữ tin Telegram dựng sẵn.
 */
export const ProactiveAlertSchema = z
  .object({
    date: LocalDateSchema,
    code: ProactiveAlertCodeSchema,
    alert: RecommendationAlertSchema,
    messageText: z.string().min(1),
    createdAt: IsoDateTimeSchema,
  })
  .refine((a) => a.alert.code === a.code, { message: "alert.code phải trùng code", path: ["alert", "code"] })
  .meta({ id: "ProactiveAlert" });
export type ProactiveAlert = z.infer<typeof ProactiveAlertSchema>;

/** `GET /api/me/proactive-alerts?from&to`: mới nhất trước. */
export const ProactiveAlertListResponseSchema = z
  .object({ alerts: z.array(ProactiveAlertSchema) })
  .meta({ id: "ProactiveAlertListResponse" });
export type ProactiveAlertListResponse = z.infer<typeof ProactiveAlertListResponseSchema>;
