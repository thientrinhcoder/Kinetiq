import { z } from "zod";
import { DEFAULT_TIMEZONE, LocalDateSchema } from "./common.js";
import { BASELINE_DAYS_REQUIRED, RecoveryZoneSchema } from "./today.js";

// Hồ sơ người dùng cho công thức điểm (`GET/PUT /api/me/profile`) và điểm của một ngày kèm phần
// giải thích (`GET /api/scores/:date`). Công thức ở docs/health-metrics-formula-spec.md.

export const SexSchema = z.enum(["male", "female", "unspecified"]).meta({ id: "Sex" });
export type Sex = z.infer<typeof SexSchema>;

/** Nền nhu cầu ngủ người dùng tự chỉnh, phút (Spec §5.1). */
export const SLEEP_NEED_BASE_RANGE = { min: 390, max: 570 } as const;

/** Năm hiện tại theo giờ Việt Nam, tính ở mỗi lần kiểm để API chạy qua giao thừa vẫn đúng. */
function currentYearInVietnam(now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-CA", { timeZone: DEFAULT_TIMEZONE, year: "numeric" }).format(now));
}

const BirthYearSchema = z
  .number()
  .int()
  .min(1900)
  .refine((year) => year <= currentYearInVietnam(), { message: "Năm sinh không được ở tương lai" });

export const ProfileSchema = z
  .object({
    birthYear: BirthYearSchema.nullable(),
    sex: SexSchema,
    sleepNeedBaseMin: z
      .number()
      .int()
      .min(SLEEP_NEED_BASE_RANGE.min)
      .max(SLEEP_NEED_BASE_RANGE.max)
      .nullable(),
  })
  .meta({ id: "Profile" });
export type Profile = z.infer<typeof ProfileSchema>;

/** Body của `PUT /api/me/profile`: gửi trường nào cập nhật trường đó. */
export const UpdateProfileRequestSchema = ProfileSchema.partial()
  .refine((body) => Object.keys(body).length > 0, { message: "Cần ít nhất một trường để cập nhật" })
  .meta({ id: "UpdateProfileRequest" });
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const ScoreKindSchema = z.enum(["recovery", "sleep", "strain"]).meta({ id: "ScoreKind" });
export type ScoreKind = z.infer<typeof ScoreKindSchema>;

/** `provisional`: nền 7–13 ngày ("Tạm tính"); `full`: từ 14 ngày. */
export const ScoreConfidenceSchema = z.enum(["provisional", "full"]).meta({ id: "ScoreConfidence" });

export const ScoreFlagSchema = z
  .enum([
    "missing_hrv",
    "main_sleep_too_short",
    "low_wear_coverage",
    "activities_only",
    "provisional",
    "cap_illness_signs",
    "cap_journal_sick",
    "cap_skin_temp",
    "rhr_component_skipped",
    "respiration_component_skipped",
    "default_profile_used",
    "no_main_sleep",
    "device_changed",
    "strain_not_computable",
    "bodyweight_sets_skipped",
  ])
  .meta({ id: "ScoreFlag" });
export type ScoreFlag = z.infer<typeof ScoreFlagSchema>;

export const ScoreComponentSchema = z
  .object({
    key: z.string().min(1),
    value: z.number().nullable(),
    unit: z.enum(["ms", "bpm", "brpm", "pct", "min", "trimp", "kg", "ratio"]),
    baseline: z.number().nullable(),
    z: z.number().nullable(),
    weight: z.number().nullable(),
    contribution: z.number().nullable(),
  })
  .meta({ id: "ScoreComponent" });
export type ScoreComponent = z.infer<typeof ScoreComponentSchema>;

const scoreBase = {
  confidence: ScoreConfidenceSchema.nullable(),
  components: z.array(ScoreComponentSchema),
  flags: z.array(ScoreFlagSchema),
};

export const RecoveryScoreDetailSchema = z
  .object({
    /** Số thực 1–99, giao diện làm tròn khi hiển thị; null khi không tính được. */
    value: z.number().min(0).max(100).nullable(),
    band: RecoveryZoneSchema.nullable(),
    /** Trần an toàn đã áp (Spec §4.3), nếu có. */
    cap: z.number().nullable(),
    ...scoreBase,
  })
  .meta({ id: "RecoveryScoreDetail" });

export const SleepBandSchema = z.enum(["optimal", "sufficient", "insufficient"]).meta({ id: "SleepBand" });

export const SleepScoreDetailSchema = z
  .object({
    value: z.number().min(0).max(100).nullable(),
    band: SleepBandSchema.nullable(),
    need: z.object({
      totalMin: z.number().nonnegative(),
      baseMin: z.number().nonnegative(),
      strainBonusMin: z.number().nonnegative(),
      debtMin: z.number().nonnegative(),
      napDeductionMin: z.number().nonnegative(),
    }),
    secondary: z.object({
      efficiencyPct: z.number().nullable(),
      consistency: z.number().nullable(),
      restorativePct: z.number().nullable(),
      debtMin: z.number().nonnegative(),
    }),
    /** Giờ nên đi ngủ tối nay, `HH:mm` giờ Việt Nam; null khi chưa đủ dữ liệu. */
    bedtime: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    ...scoreBase,
  })
  .meta({ id: "SleepScoreDetail" });

export const LoadBandSchema = z.enum(["decreasing", "optimal", "high", "too_fast"]).meta({ id: "LoadBand" });

export const StrainScoreDetailSchema = z
  .object({
    value: z.number().min(0).max(21).nullable(),
    trimp: z.number().nonnegative().nullable(),
    activities: z.array(
      z.object({
        activityId: z.string().min(1),
        type: z.string().min(1),
        name: z.string().nullable(),
        startAt: z.iso.datetime({ offset: true }),
        durationMin: z.number().nonnegative(),
        trimp: z.number().nonnegative(),
        strain: z.number().min(0).max(21),
        muscularLoadKg: z.number().nonnegative(),
      }),
    ),
    target: z.object({ min: z.number(), max: z.number(), cap: z.number().nullable() }).nullable(),
    load: z
      .object({
        acute: z.number().nonnegative(),
        chronic: z.number().nonnegative(),
        acwr: z.number().nonnegative(),
        diffPct: z.number(),
        band: LoadBandSchema,
      })
      .nullable(),
    ...scoreBase,
  })
  .meta({ id: "StrainScoreDetail" });

export const ScoreCalibrationSchema = z
  .object({
    stage: z.enum(["learning", "provisional", "full"]),
    daysCollected: z.number().int().min(0),
    daysRequired: z.literal(BASELINE_DAYS_REQUIRED),
  })
  .meta({ id: "ScoreCalibration" });

/** Phản hồi `GET /api/scores/:date`. */
export const ScoreDaySchema = z
  .object({
    date: LocalDateSchema,
    algoVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    calibration: ScoreCalibrationSchema,
    recovery: RecoveryScoreDetailSchema,
    sleep: SleepScoreDetailSchema,
    strain: StrainScoreDetailSchema,
  })
  .meta({ id: "ScoreDay" });
export type ScoreDay = z.infer<typeof ScoreDaySchema>;
