import { z } from "zod";
import { TrainingGoalSchema } from "./advice.js";
import { DEFAULT_TIMEZONE, LocalDateSchema } from "./common.js";
import { RecoveryZoneSchema, ScoreCalibrationSchema, type ScoreCalibration } from "./score-common.js";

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

const QuitYearSchema = z
  .number()
  .int()
  .min(1900)
  .refine((year) => year <= currentYearInVietnam(), { message: "Năm bỏ thuốc không được ở tương lai" });

/** Chiều cao người dùng nhập, cm. Chưa vào công thức điểm nào (Spec §15.2). */
export const HEIGHT_CM_RANGE = { min: 100, max: 230 } as const;

/** Tình trạng hút thuốc. `former` có thể kèm năm bỏ thuốc. Chưa vào công thức điểm nào (Spec §15.2). */
export const SmokingStatusSchema = z.enum(["never", "former", "current", "unspecified"]).meta({ id: "SmokingStatus" });
export type SmokingStatus = z.infer<typeof SmokingStatusSchema>;

/** Mục tiêu phút cường độ tuần người dùng tự đặt, phút (vùng 2–5 của buổi tập). */
export const WEEKLY_INTENSITY_GOAL_RANGE = { min: 30, max: 1500 } as const;

/**
 * Giờ đồng bộ và sinh khuyến nghị buổi sáng mặc định (giờ Việt Nam), dùng khi người dùng chưa có dòng
 * `notification_prefs`; trùng mặc định của cột `notification_prefs.morning_time`.
 */
export const DEFAULT_MORNING_TIME = "06:25";

/** Giờ buổi sáng `HH:MM` (00:00–23:59), giờ Việt Nam. */
export const MorningTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ phải có dạng HH:MM, từ 00:00 tới 23:59");

const ProfileFieldsSchema = z.object({
  birthYear: BirthYearSchema.nullable(),
  sex: SexSchema,
  sleepNeedBaseMin: z
    .number()
    .int()
    .min(SLEEP_NEED_BASE_RANGE.min)
    .max(SLEEP_NEED_BASE_RANGE.max)
    .nullable(),
  heightCm: z.number().min(HEIGHT_CM_RANGE.min).max(HEIGHT_CM_RANGE.max).nullable(),
  smokingStatus: SmokingStatusSchema,
  /** Năm bỏ thuốc (lưu năm, không lưu "số năm đã bỏ" để khỏi phải sửa theo thời gian). */
  smokingQuitYear: QuitYearSchema.nullable(),
  /** Mục tiêu phút cường độ tuần; `null` là chưa đặt, công thức dùng `DEFAULT_WEEKLY_INTENSITY_GOAL_MIN` (150). */
  weeklyIntensityGoalMin: z
    .number()
    .int()
    .min(WEEKLY_INTENSITY_GOAL_RANGE.min)
    .max(WEEKLY_INTENSITY_GOAL_RANGE.max)
    .nullable(),
  /** Mục tiêu thể lực, quyết định vùng tim được khuyên tập; mặc định `maintain`. */
  trainingGoal: TrainingGoalSchema,
  /** Giờ đồng bộ và sinh khuyến nghị buổi sáng (lưu ở `notification_prefs.morning_time`); mặc định `06:25`. */
  morningTime: MorningTimeSchema,
});

type SmokingFields = { birthYear?: number | null; smokingStatus?: SmokingStatus; smokingQuitYear?: number | null };

/**
 * Năm bỏ thuốc chỉ đi với `former` và không sớm hơn năm sinh. Với thân cập nhật, chỉ kiểm các trường có
 * trong cùng thân: API kiểm lại trên hồ sơ sau khi gộp.
 */
function checkSmoking(body: SmokingFields, ctx: z.RefinementCtx): void {
  const quitYear = body.smokingQuitYear;
  if (quitYear === undefined || quitYear === null) return;
  if (body.smokingStatus !== undefined && body.smokingStatus !== "former") {
    ctx.addIssue({ code: "custom", path: ["smokingQuitYear"], message: "Năm bỏ thuốc chỉ dùng khi đã bỏ thuốc" });
  }
  if (typeof body.birthYear === "number" && quitYear < body.birthYear) {
    ctx.addIssue({ code: "custom", path: ["smokingQuitYear"], message: "Năm bỏ thuốc không được trước năm sinh" });
  }
}

export const ProfileSchema = ProfileFieldsSchema.superRefine(checkSmoking).meta({ id: "Profile" });
export type Profile = z.infer<typeof ProfileSchema>;

/** Body của `PUT /api/me/profile`: gửi trường nào cập nhật trường đó. */
export const UpdateProfileRequestSchema = ProfileFieldsSchema.partial()
  .refine((body) => Object.keys(body).length > 0, { message: "Cần ít nhất một trường để cập nhật" })
  .superRefine(checkSmoking)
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

/*
 * Phần lưu ở cột `scores.components` (jsonb) của mỗi dòng điểm: đúng phần riêng của loại điểm đó trong
 * `ScoreDaySchema`, bỏ `value` và `confidence` vì hai trường này đã có cột riêng. Luồng tính lại ghi
 * đúng dạng này; API đọc lại và ghép thành `ScoreDay` bằng `scoreDayFromRows`.
 */

/** `scores.components` của dòng `kind = recovery`: `{ band, cap, components, flags }`. */
export const StoredRecoveryComponentsSchema = RecoveryScoreDetailSchema.omit({ value: true, confidence: true });
export type StoredRecoveryComponents = z.infer<typeof StoredRecoveryComponentsSchema>;

/** `scores.components` của dòng `kind = sleep`: `{ band, need, secondary, bedtime, components, flags }`. */
export const StoredSleepComponentsSchema = SleepScoreDetailSchema.omit({ value: true, confidence: true });
export type StoredSleepComponents = z.infer<typeof StoredSleepComponentsSchema>;

/** `scores.components` của dòng `kind = strain`: `{ trimp, activities, target, load, components, flags }`. */
export const StoredStrainComponentsSchema = StrainScoreDetailSchema.omit({ value: true, confidence: true });
export type StoredStrainComponents = z.infer<typeof StoredStrainComponentsSchema>;

/** Một dòng `scores` đã đọc từ database, chỉ các cột cần để ghép `ScoreDay`. */
export interface ScoreRow {
  kind: ScoreKind;
  /** `null` khi ngày có dòng nhưng không tính được điểm; lý do nằm ở `flags` của `components`. */
  value: number | null;
  /** `null` khi không có điểm hoặc nền HRV còn đang học (n < 7). */
  confidence: z.infer<typeof ScoreConfidenceSchema> | null;
  algoVersion: string;
  /** Nội dung cột jsonb, chưa kiểm; được kiểm bằng schema `Stored…ComponentsSchema` theo `kind`. */
  components: unknown;
}

/** Chi tiết khi loại điểm đó chưa có dòng nào: không có điểm, không thành phần, không cờ. */
const EMPTY_DETAIL = {
  recovery: { value: null, band: null, cap: null, confidence: null, components: [], flags: [] },
  sleep: {
    value: null,
    band: null,
    need: { totalMin: 0, baseMin: 0, strainBonusMin: 0, debtMin: 0, napDeductionMin: 0 },
    secondary: { efficiencyPct: null, consistency: null, restorativePct: null, debtMin: 0 },
    bedtime: null,
    confidence: null,
    components: [],
    flags: [],
  },
  strain: { value: null, trimp: null, activities: [], target: null, load: null, confidence: null, components: [], flags: [] },
} as const satisfies Pick<ScoreDay, ScoreKind>;

const STORED_SCHEMAS = {
  recovery: StoredRecoveryComponentsSchema,
  sleep: StoredSleepComponentsSchema,
  strain: StoredStrainComponentsSchema,
} as const;

/**
 * Ghép các dòng `scores` của một ngày (cùng một `algoVersion`) thành `ScoreDay`. Loại chưa có dòng thì
 * điểm null và không có thành phần. `algoVersion` của kết quả lấy từ các dòng; không có dòng nào thì lấy
 * `defaultAlgoVersion`.
 *
 * Ném lỗi khi các dòng lệch phiên bản, trùng loại, hoặc `components` sai dạng: đó là dữ liệu hỏng, nơi
 * gọi nên trả 500 thay vì trả điểm sai.
 */
export function scoreDayFromRows(
  date: string,
  rows: ReadonlyArray<ScoreRow>,
  calibration: ScoreCalibration,
  defaultAlgoVersion?: string,
): ScoreDay {
  const versions = new Set(rows.map((row) => row.algoVersion));
  if (versions.size > 1) {
    throw new Error(`scoreDayFromRows: các dòng lệch phiên bản công thức (${[...versions].join(", ")})`);
  }
  const algoVersion = rows[0]?.algoVersion ?? defaultAlgoVersion;
  if (algoVersion === undefined) {
    throw new Error("scoreDayFromRows: không có dòng nào và không có phiên bản mặc định");
  }

  const details: Record<ScoreKind, unknown> = { ...EMPTY_DETAIL };
  const seen = new Set<ScoreKind>();
  for (const row of rows) {
    if (seen.has(row.kind)) throw new Error(`scoreDayFromRows: trùng dòng ${row.kind} ngày ${date}`);
    seen.add(row.kind);
    const stored = STORED_SCHEMAS[row.kind].parse(row.components);
    details[row.kind] = { ...stored, value: row.value, confidence: row.confidence };
  }

  return ScoreDaySchema.parse({ date, algoVersion, calibration, ...details });
}
