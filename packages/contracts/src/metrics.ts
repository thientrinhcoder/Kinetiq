import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";
import { EnergyDaySchema, StressDaySchema } from "./derived.js";
import {
  IntradaySeriesSchema,
  METRIC_CATALOG,
  MetricCodeSchema,
  NON_SCALAR_FORMATS,
  scalarMetricsForScreen,
  seriesMetricsForScreen,
  type MetricCatalogScreen,
  type MetricCode,
  type MetricScreen,
} from "./metric-catalog.js";
import { BodyMetricProvenanceSchema } from "./body-measurements.js";
import { ScoreCalibrationSchema } from "./score-common.js";
import { RecommendationAlertSchema, TodayActivitySchema } from "./today.js";

// Phản hồi theo màn của tab Chỉ số (`GET /api/metrics/:screen?date=`) và xu hướng
// (`GET /api/metrics/trend?metric=&range=&end=`). Mọi chỉ số của màn có mặt kèm `status`, không bỏ vắng:
// thiếu dữ liệu là `no_data` với `value: null`, không bao giờ 0; trường gói Personal không có là `unsupported`.

/**
 * `ok` có số; `no_data` (`Không có dữ liệu`): người dùng đã từng có giá trị của mã này nhưng ngày đó trống,
 * hoặc dữ liệu nguồn hỏng (không hữu hạn, chuỗi lỗi); `unsupported` (`Thiết bị không hỗ trợ`): mã
 * `unsupported` của danh mục, **hoặc** mã `supported` mà người dùng chưa từng có giá trị nào (ví dụ VO2 max
 * của tài khoản chỉ đeo Cirqa).
 */
export const MetricStatusSchema = z.enum(["ok", "no_data", "unsupported"]).meta({ id: "MetricStatus" });
export type MetricStatus = z.infer<typeof MetricStatusSchema>;

/**
 * Nền cá nhân cùng đơn vị với giá trị (Spec §2.2): `mean` là tâm, `sd` là độ rộng một σ, `low`…`high` là
 * dải nền để tô trên biểu đồ. Dải không nhất thiết đối xứng quanh `mean`: HRV tính trên thang log, ví dụ tâm
 * 58 ms, thấp 53,54, cao 62,83 (lấy từ `baseline-deviation` của `@kinetiq/scoring`).
 */
export const MetricBaselineSchema = z
  .object({ mean: z.number(), sd: z.number().min(0), low: z.number(), high: z.number() })
  .refine((b) => b.low <= b.mean && b.mean <= b.high, { message: "cần low ≤ mean ≤ high", path: ["mean"] })
  .meta({ id: "MetricBaseline" });
export type MetricBaseline = z.infer<typeof MetricBaselineSchema>;

/** Khoảng giá trị (khung giờ, khoảng nền HRV của Garmin, Strain mục tiêu), cùng đơn vị với chỉ số. */
export const MetricRangeSchema = z
  .object({ low: z.number(), high: z.number() })
  .refine((r) => r.low <= r.high, { message: "low không lớn hơn high", path: ["low"] })
  .meta({ id: "MetricRange" });
export type MetricRange = z.infer<typeof MetricRangeSchema>;

/**
 * Một giá trị đơn của chỉ số. `status` khác `ok` thì không có số, nhãn, khoảng hay nền. Khi `ok`:
 * - định dạng `label`: nhãn chữ ở `text` (không rỗng), `value` và `range` `null`;
 * - mã danh mục có `range: true` (khung giờ, khoảng nền HRV Garmin, Strain mục tiêu): bắt buộc `range`;
 * - mã số khác: bắt buộc `value` hữu hạn; `range` chỉ là thông tin phụ; không có `text`.
 * API dựng mảng này bằng `buildScreenMetrics`, không tự lắp từng phần tử.
 */
export const MetricValueSchema = z
  .object({
    code: MetricCodeSchema,
    status: MetricStatusSchema,
    value: z.number().nullable(),
    text: z.string().regex(/\S/, "text không được rỗng").nullable().optional(),
    range: MetricRangeSchema.nullable().optional(),
    /** Nền cá nhân; `null` khi đang học hoặc chỉ số không có nền. */
    baseline: MetricBaselineSchema.nullable().optional(),
  })
  .superRefine((m, ctx) => {
    const def = METRIC_CATALOG[m.code];
    if (NON_SCALAR_FORMATS.has(def.format)) {
      ctx.addIssue({ code: "custom", message: `${m.code} không phải giá trị đơn`, path: ["code"] });
    }
    if (def.support === "unsupported" && m.status !== "unsupported") {
      ctx.addIssue({ code: "custom", message: `${m.code} không có trong gói Personal: status phải là unsupported`, path: ["status"] });
    }
    const hasText = m.text !== undefined && m.text !== null;
    const hasRange = m.range !== undefined && m.range !== null;
    if (m.status !== "ok") {
      if (m.value !== null || hasText || hasRange || (m.baseline !== undefined && m.baseline !== null)) {
        ctx.addIssue({ code: "custom", message: "status khác ok thì value, text, range, baseline phải null", path: ["value"] });
      }
      return;
    }
    if (def.format === "label") {
      if (!hasText) ctx.addIssue({ code: "custom", message: `${m.code} định dạng label: ok cần text`, path: ["text"] });
      if (m.value !== null || hasRange) {
        ctx.addIssue({ code: "custom", message: `${m.code} định dạng label: value và range phải null`, path: ["value"] });
      }
      return;
    }
    if (hasText) ctx.addIssue({ code: "custom", message: `${m.code} không phải label: không có text`, path: ["text"] });
    if (def.range && !hasRange) {
      ctx.addIssue({ code: "custom", message: `${m.code} là dạng khoảng: ok cần range`, path: ["range"] });
    }
    if (!def.range && m.value === null) {
      ctx.addIssue({ code: "custom", message: `${m.code}: ok cần value (range chỉ là phụ)`, path: ["value"] });
    }
  })
  .meta({ id: "MetricValue" });
export type MetricValue = z.infer<typeof MetricValueSchema>;

/**
 * Một chuỗi trong ngày của màn; `ok` khi và chỉ khi có ít nhất một điểm có giá trị, `status` khác `ok`
 * thì `points` rỗng. API dựng bằng `buildScreenSeries` sau `normalizeIntradaySeries`: chuỗi hỏng hạ
 * thành `no_data`, không làm cả màn lỗi.
 */
export const MetricSeriesSchema = z
  .object({ code: MetricCodeSchema, status: MetricStatusSchema, points: IntradaySeriesSchema })
  .superRefine((s, ctx) => {
    const def = METRIC_CATALOG[s.code];
    if (def.format !== "series") {
      ctx.addIssue({ code: "custom", message: `${s.code} không phải chuỗi trong ngày`, path: ["code"] });
    }
    if (def.support === "unsupported" && s.status !== "unsupported") {
      ctx.addIssue({ code: "custom", message: `${s.code} không có trong gói Personal: status phải là unsupported`, path: ["status"] });
    }
    if (s.status === "ok" ? !s.points.some((p) => p[1] !== null) : s.points.length > 0) {
      ctx.addIssue({ code: "custom", message: "ok khi và chỉ khi có điểm có giá trị; khác ok thì points rỗng", path: ["points"] });
    }
  })
  .meta({ id: "MetricSeries" });
export type MetricSeries = z.infer<typeof MetricSeriesSchema>;

/**
 * Kiểm `metrics` (và `series` nếu truyền) chứa đúng một lần mọi mã của màn theo đúng thứ tự danh mục,
 * không thiếu, không thừa mã màn khác. Dùng chung cho phản hồi màn và chi tiết hoạt động.
 */
export function checkMetricCoverage(
  screen: MetricCatalogScreen,
  metrics: ReadonlyArray<{ code: MetricCode }>,
  series: ReadonlyArray<{ code: MetricCode }> | null,
  ctx: z.RefinementCtx,
): void {
  const check = (field: "metrics" | "series", got: ReadonlyArray<{ code: MetricCode }>, expected: MetricCode[]) => {
    const codes = got.map((m) => m.code);
    const seen = new Set(codes);
    if (seen.size !== codes.length) ctx.addIssue({ code: "custom", message: "mỗi mã chỉ xuất hiện một lần", path: [field] });
    const want = new Set(expected);
    const missing = expected.filter((c) => !seen.has(c));
    const extra = codes.filter((c) => !want.has(c));
    if (missing.length > 0) ctx.addIssue({ code: "custom", message: `thiếu mã: ${missing.join(", ")}`, path: [field] });
    if (extra.length > 0) ctx.addIssue({ code: "custom", message: `mã không thuộc màn ${screen}: ${extra.join(", ")}`, path: [field] });
    if (missing.length === 0 && extra.length === 0 && seen.size === codes.length && codes.some((c, i) => c !== expected[i])) {
      ctx.addIssue({ code: "custom", message: "mã phải theo thứ tự danh mục", path: [field] });
    }
  };
  check("metrics", metrics, scalarMetricsForScreen(screen));
  if (series) check("series", series, seriesMetricsForScreen(screen));
}

/** Thời gian trong một vùng nhịp tim (hoặc công suất), phút. */
export const ZoneTimeSchema = z
  .object({ zone: z.number().int().min(1).max(5), minutes: z.number().min(0) })
  .meta({ id: "ZoneTime" });
export type ZoneTime = z.infer<typeof ZoneTimeSchema>;

/** Đúng năm vùng theo thứ tự 1–5. */
export const FiveZonesSchema = z
  .array(ZoneTimeSchema)
  .length(5)
  .refine((zones) => zones.every((zone, i) => zone.zone === i + 1), { message: "vùng phải theo thứ tự 1–5" });

const sortedByStart = <T extends { startAt: string }>(list: T[]) =>
  list.every((a, i) => i === 0 || Date.parse(list[i - 1]!.startAt) <= Date.parse(a.startAt));

function screenBase<S extends MetricScreen>(screen: S) {
  return {
    screen: z.literal(screen),
    /** Ngày đang xem `YYYY-MM-DD` giờ Việt Nam. */
    date: LocalDateSchema,
    timezone: z.string().min(1),
    /** Giai đoạn hiệu chỉnh nền cá nhân 14 ngày (Spec §2.2). */
    calibration: ScoreCalibrationSchema,
    /** Lần đồng bộ gần nhất có dữ liệu cho màn; `null` khi chưa có. */
    updatedAt: IsoDateTimeSchema.nullable(),
    /** Mọi mã giá trị đơn của màn, theo thứ tự danh mục. */
    metrics: z.array(MetricValueSchema),
    /** Mọi mã chuỗi trong ngày của màn. */
    series: z.array(MetricSeriesSchema),
  };
}

function coverage(screen: MetricScreen) {
  return (r: { metrics: MetricValue[]; series: MetricSeries[] }, ctx: z.RefinementCtx) =>
    checkMetricCoverage(screen, r.metrics, r.series, ctx);
}

/** Một giấc ngủ trưa (`nap.sessions`). */
export const NapSessionSchema = z
  .object({
    startAt: IsoDateTimeSchema,
    endAt: IsoDateTimeSchema,
    durationMin: z.number().min(0),
    /** Nguồn ghi của Garmin (`napSource`), ví dụ `DEVICE`; `null` khi không có. */
    source: z.string().min(1).nullable(),
  })
  .refine((n) => Date.parse(n.endAt) > Date.parse(n.startAt), { message: "endAt phải sau startAt", path: ["endAt"] })
  .meta({ id: "NapSession" });
export type NapSession = z.infer<typeof NapSessionSchema>;

export const SleepScreenResponseSchema = z
  .object({ ...screenBase("sleep"), naps: z.array(NapSessionSchema).refine(sortedByStart, { message: "naps phải sắp theo startAt" }) })
  .superRefine(coverage("sleep"))
  .meta({ id: "SleepScreenResponse" });
export type SleepScreenResponse = z.infer<typeof SleepScreenResponseSchema>;

export const StrainScreenResponseSchema = z
  .object({
    ...screenBase("strain"),
    /** Hoạt động trong ngày sinh lý, sắp theo `startAt`. */
    activities: z.array(TodayActivitySchema).refine(sortedByStart, { message: "activities phải sắp theo startAt" }),
    /** Tổng thời gian theo vùng nhịp tim của các hoạt động trong ngày; `null` khi không có hoạt động có nhịp tim. */
    hrZones: FiveZonesSchema.nullable(),
  })
  .superRefine(coverage("strain"))
  .meta({ id: "StrainScreenResponse" });
export type StrainScreenResponse = z.infer<typeof StrainScreenResponseSchema>;

/** Mốc nhịp tim cao bất thường của Garmin (`hr.abnormal_events`). */
export const AbnormalHrSchema = z
  .object({
    thresholdBpm: z.number().int().positive().nullable(),
    events: z.array(z.object({ at: IsoDateTimeSchema, bpm: z.number().int().positive() })),
  })
  .meta({ id: "AbnormalHr" });

/**
 * Dải nền cá nhân của ngày đang xem cho ba chỉ số của cảnh báo lệch nền (Spec §2.2, §9): HRV đêm (ms, dải
 * lệch vì nền tính trên thang log), nhịp tim nghỉ, nhịp thở khi ngủ (`sleep.resp_avg`). `null` khi chỉ số
 * còn đang học (dưới 7 ngày hợp lệ trong 28 ngày trước).
 */
export const RecoveryBaselineBandsSchema = z
  .object({
    hrv: MetricBaselineSchema.nullable(),
    restingHr: MetricBaselineSchema.nullable(),
    respiration: MetricBaselineSchema.nullable(),
  })
  .meta({ id: "RecoveryBaselineBands" });
export type RecoveryBaselineBands = z.infer<typeof RecoveryBaselineBandsSchema>;

/**
 * Một cảnh báo lệch nền đã bật trong một ngày, kèm lời văn cố định đã duyệt (tiêu đề và câu mô tả), chỉ so
 * với nền của chính người dùng, không nêu bệnh, không khuyên đi khám.
 */
export const BaselineAlertEventSchema = RecommendationAlertSchema.safeExtend({
  date: LocalDateSchema,
  title: z.string().min(1),
  message: z.string().min(1),
}).meta({ id: "BaselineAlertEvent" });
export type BaselineAlertEvent = z.infer<typeof BaselineAlertEventSchema>;

/** Lịch sử cảnh báo lệch nền `from`…`to` (tối đa 90 ngày, kết thúc ở ngày đang xem), mới trước. */
export const BaselineAlertHistorySchema = z
  .object({
    from: LocalDateSchema,
    to: LocalDateSchema,
    /** Câu chung dưới thẻ: so với mức nền, không phải chẩn đoán. */
    note: z.string().min(1),
    events: z
      .array(BaselineAlertEventSchema)
      .refine((list) => list.every((e, i) => i === 0 || list[i - 1]!.date >= e.date), { message: "events phải mới trước" }),
  })
  .refine((h) => h.from <= h.to, { message: "from không sau to", path: ["from"] })
  .meta({ id: "BaselineAlertHistory" });
export type BaselineAlertHistory = z.infer<typeof BaselineAlertHistorySchema>;

export const RecoveryScreenResponseSchema = z
  .object({
    ...screenBase("recovery"),
    /** Cảnh báo lệch nền đang bật (Spec §9), cùng dạng với màn Hôm nay. */
    alerts: z.array(RecommendationAlertSchema),
    abnormalHr: AbnormalHrSchema,
    /** Dải nền của ngày đang xem; vắng ở phản hồi cũ. */
    baselineBands: RecoveryBaselineBandsSchema.optional(),
    /** Lịch sử cảnh báo lệch nền 90 ngày; vắng ở phản hồi cũ. */
    alertHistory: BaselineAlertHistorySchema.optional(),
  })
  .superRefine(coverage("recovery"))
  .meta({ id: "RecoveryScreenResponse" });
export type RecoveryScreenResponse = z.infer<typeof RecoveryScreenResponseSchema>;

/** Sự kiện ảnh hưởng Body Battery của Garmin (`energy.vendor_events`). */
export const BodyBatteryEventSchema = z
  .object({
    /** Loại sự kiện thô của Garmin, ví dụ `SLEEP`, `ACTIVITY`, `STRESS`. */
    type: z.string().min(1),
    startAt: IsoDateTimeSchema,
    durationMin: z.number().min(0),
    /** Điểm Body Battery thay đổi, âm là tiêu. */
    impact: z.number().int(),
  })
  .meta({ id: "BodyBatteryEvent" });
export type BodyBatteryEvent = z.infer<typeof BodyBatteryEventSchema>;

export const StressScreenResponseSchema = z
  .object({
    ...screenBase("stress"),
    /** Căng thẳng tự tính của ngày, có chuỗi 2 phút cho đường 24 giờ; `null` khi chưa tính. */
    stressDay: StressDaySchema.nullable(),
    /** Năng lượng tự tính của ngày, có chuỗi 10 phút; `null` khi chưa tính. */
    energyDay: EnergyDaySchema.nullable(),
    bodyBatteryEvents: z
      .array(BodyBatteryEventSchema)
      .refine(sortedByStart, { message: "bodyBatteryEvents phải sắp theo startAt" }),
  })
  .superRefine(coverage("stress"))
  .meta({ id: "StressScreenResponse" });
export type StressScreenResponse = z.infer<typeof StressScreenResponseSchema>;

/** Thành phần tuổi thể lực của Garmin (`fitness.vendor_age.components`). */
export const FitnessAgeComponentsSchema = z
  .object({
    bmi: z.number().positive().nullable(),
    restingHr: z.number().int().positive().nullable(),
    vigorousDaysAvg: z.number().min(0).nullable(),
    vigorousMinutesAvg: z.number().min(0).nullable(),
  })
  .meta({ id: "FitnessAgeComponents" });

export const FitnessScreenResponseSchema = z
  .object({
    ...screenBase("fitness"),
    /** Mốc dưới năm vùng nhịp tim (`zones.floor`), tăng dần; `null` khi Garmin chưa có vùng. */
    hrZoneFloors: z
      .array(z.number().int().positive())
      .length(5)
      .refine((f) => f.every((v, i) => i === 0 || f[i - 1]! < v), { message: "mốc vùng phải tăng dần" })
      .nullable(),
    fitnessAgeComponents: FitnessAgeComponentsSchema.nullable(),
  })
  .superRefine(coverage("fitness"))
  .meta({ id: "FitnessScreenResponse" });
export type FitnessScreenResponse = z.infer<typeof FitnessScreenResponseSchema>;

/** Nguồn và ngày đo của một chỉ số `body.*` đang hiện trên màn. */
export const BodyMetricSourceSchema = BodyMetricProvenanceSchema.extend({ code: MetricCodeSchema }).meta({ id: "BodyMetricSource" });
export type BodyMetricSource = z.infer<typeof BodyMetricSourceSchema>;

export const BodyScreenResponseSchema = z
  .object({
    ...screenBase("body"),
    /** Mỗi chỉ số cơ thể có số: lần đo mới nhất lấy từ Garmin hay lần khám tự nhập, đo ngày nào. */
    bodySources: z.array(BodyMetricSourceSchema),
  })
  .superRefine(coverage("body"))
  .meta({ id: "BodyScreenResponse" });
export type BodyScreenResponse = z.infer<typeof BodyScreenResponseSchema>;

/** Schema phản hồi theo màn, để API và web chọn đúng schema từ tham số `:screen`. */
export const METRIC_SCREEN_RESPONSE_SCHEMAS = {
  sleep: SleepScreenResponseSchema,
  strain: StrainScreenResponseSchema,
  recovery: RecoveryScreenResponseSchema,
  stress: StressScreenResponseSchema,
  fitness: FitnessScreenResponseSchema,
  body: BodyScreenResponseSchema,
} as const satisfies Record<MetricScreen, z.ZodType>;

export type MetricScreenResponseMap = {
  [S in MetricScreen]: z.infer<(typeof METRIC_SCREEN_RESPONSE_SCHEMAS)[S]>;
};

/** Phản hồi `GET /api/metrics/:screen`, phân biệt theo `screen`. */
export const MetricScreenResponseSchema = z
  .discriminatedUnion("screen", [
    SleepScreenResponseSchema,
    StrainScreenResponseSchema,
    RecoveryScreenResponseSchema,
    StressScreenResponseSchema,
    FitnessScreenResponseSchema,
    BodyScreenResponseSchema,
  ])
  .meta({ id: "MetricScreenResponse" });
export type MetricScreenResponse = z.infer<typeof MetricScreenResponseSchema>;

/** Query `GET /api/metrics/:screen?date=`; bỏ trống là hôm nay giờ Việt Nam. */
export const MetricScreenQuerySchema = z.object({ date: LocalDateSchema.optional() }).meta({ id: "MetricScreenQuery" });
export type MetricScreenQuery = z.infer<typeof MetricScreenQuerySchema>;

// Xu hướng

/** Khoảng ngắn: phản hồi mỗi ngày một điểm. */
export const TREND_RANGES = [7, 30, 90] as const;
/** Khoảng dài: 365 ngày, hoặc `all` từ ngày đầu có dữ liệu; phản hồi luôn gộp theo kỳ. */
export const LONG_TREND_RANGES = [365, "all"] as const;
export const TrendRangeSchema = z
  .union([z.literal(7), z.literal(30), z.literal(90), z.literal(365), z.literal("all")])
  .meta({ id: "TrendRange" });
export type TrendRange = z.infer<typeof TrendRangeSchema>;

/** Kỳ gộp của xu hướng; tuần bắt đầu Thứ Hai, mọi kỳ theo lịch Việt Nam. */
export const TREND_BUCKETS = ["day", "week", "month", "year"] as const;
export const TrendBucketSchema = z.enum(TREND_BUCKETS).meta({ id: "TrendBucket" });
export type TrendBucket = z.infer<typeof TrendBucketSchema>;

const trendMetric = MetricCodeSchema.refine((code) => METRIC_CATALOG[code].trend, {
  message: "chỉ số này không có xu hướng",
});

/** Query `GET /api/metrics/trend?metric=&range=&bucket=&end=`; `range` đến từ chuỗi query nên số được ép kiểu. */
export const TrendQuerySchema = z
  .object({
    metric: trendMetric,
    range: z.union([z.literal("all"), z.coerce.number()]).pipe(TrendRangeSchema),
    /** Bỏ trống: khoảng ngắn trả theo ngày như trước; khoảng dài tự chọn kỳ (`defaultTrendBucket`). */
    bucket: TrendBucketSchema.optional(),
    /** Ngày cuối của cửa sổ; bỏ trống là hôm nay giờ Việt Nam. */
    end: LocalDateSchema.optional(),
  })
  .meta({ id: "TrendQuery" });
export type TrendQuery = z.infer<typeof TrendQuerySchema>;

/** Giai đoạn chu kỳ kinh nguyệt cho lớp phủ trên biểu đồ xu hướng. */
export const CyclePhaseSchema = z.enum(["menstrual", "follicular", "ovulation", "luteal"]).meta({ id: "CyclePhase" });
export type CyclePhase = z.infer<typeof CyclePhaseSchema>;

export const TrendCyclePhaseSchema = z
  .object({ start: LocalDateSchema, end: LocalDateSchema, phase: CyclePhaseSchema })
  .refine((c) => c.start <= c.end, { message: "start không sau end", path: ["start"] })
  .meta({ id: "TrendCyclePhase" });

/**
 * Một ngày hoặc một kỳ của xu hướng; `value` null là thiếu dữ liệu, biểu đồ để trống, không nối liền. Phản hồi có
 * `bucket` thì `date` là ngày đầu kỳ, `value` là trung bình mỗi ngày của các ngày có số (bằng `avg`), và có thêm các
 * trường còn lại. `sum` chỉ có ở chỉ số cộng được theo ngày (`trendIsAdditive`).
 */
export const TrendPointSchema = z
  .object({
    date: LocalDateSchema,
    value: z.number().nullable(),
    avg: z.number().nullable().optional(),
    min: z.number().nullable().optional(),
    max: z.number().nullable().optional(),
    sum: z.number().nullable().optional(),
    /** Số ngày trong kỳ có số; kỳ đầu và kỳ cuối có thể chỉ nằm một phần trong khoảng. */
    daysWithData: z.number().int().min(0).optional(),
  })
  .meta({ id: "TrendPoint" });
export type TrendPoint = z.infer<typeof TrendPointSchema>;

const DAY_MS = 86_400_000;
/** Cộng ngày cho `YYYY-MM-DD`; `null` khi ngày không hợp lệ (không ném lỗi trong `safeParse`). */
function addDays(date: string, days: number): string | null {
  const ms = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(ms) ? new Date(ms + days * DAY_MS).toISOString().slice(0, 10) : null;
}


/**
 * Mã có dải nền cá nhân trên biểu đồ xu hướng, kèm nguồn của dải: `hrv`, `restingHr`, `respiration` là khoá
 * trong `RecoveryBaselineBands` (nền lệch §9); `stress` là nền 28 ngày của Căng thẳng TB tự tính (§2.2). Chỉ
 * các mã này có `baseline`; mã khác luôn `baseline: null` dù đã đủ dữ liệu, nên không được coi là "đang học".
 */
export const TREND_BASELINE_KEYS = {
  "hrv.night_avg": "hrv",
  "hr.resting": "restingHr",
  "sleep.resp_avg": "respiration",
  "stress.self_avg": "stress",
} as const satisfies Partial<Record<MetricCode, keyof RecoveryBaselineBands | "stress">>;
export type TrendBaselineSource = (typeof TREND_BASELINE_KEYS)[keyof typeof TREND_BASELINE_KEYS];

/** `true` khi mã có dải nền cá nhân trên biểu đồ xu hướng. */
export function trendHasBaseline(code: MetricCode): code is keyof typeof TREND_BASELINE_KEYS {
  return Object.hasOwn(TREND_BASELINE_KEYS, code);
}

/** Chỉ số mà tổng của nhiều ngày có nghĩa (bước, quãng đường, calo, phút vận động, ngủ trưa, nước). */
const ADDITIVE_TREND_CODES: ReadonlySet<MetricCode> = new Set<MetricCode>([
  "activity_day.steps",
  "activity_day.distance",
  "activity_day.floors_up",
  "activity_day.kcal_active",
  "activity_day.kcal_total",
  "activity_day.intensity_min.moderate",
  "activity_day.intensity_min.vigorous",
  "nap.total",
  "nutrition.water_ml",
]);
export const trendIsAdditive = (code: MetricCode): boolean => ADDITIVE_TREND_CODES.has(code);

/** Ngày đầu của kỳ chứa `date` (`YYYY-MM-DD` có thật); tuần bắt đầu Thứ Hai. */
export function trendPeriodStart(date: string, bucket: TrendBucket): string {
  if (bucket === "month") return `${date.slice(0, 7)}-01`;
  if (bucket === "year") return `${date.slice(0, 4)}-01-01`;
  if (bucket === "day") return date;
  const ms = Date.parse(`${date}T00:00:00Z`);
  const sinceMonday = (new Date(ms).getUTCDay() + 6) % 7;
  return new Date(ms - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** Ngày đầu của kỳ liền sau kỳ bắt đầu ở `start`. */
export function nextTrendPeriod(start: string, bucket: TrendBucket): string {
  const [year, month, day] = start.split("-").map(Number) as [number, number, number];
  const next =
    bucket === "year"
      ? Date.UTC(year + 1, 0, 1)
      : bucket === "month"
        ? Date.UTC(year, month, 1)
        : Date.UTC(year, month - 1, day + (bucket === "week" ? 7 : 1));
  return new Date(next).toISOString().slice(0, 10);
}

/** Kỳ tự chọn theo số ngày để biểu đồ điện thoại có không quá khoảng 120 cột. */
export function defaultTrendBucket(days: number): TrendBucket {
  if (days <= 92) return "day";
  if (days <= 2 * 366) return "week";
  if (days <= 10 * 366) return "month";
  return "year";
}

/**
 * Phản hồi `GET /api/metrics/trend`. Khoảng 7, 30, 90 không hỏi `bucket`: đúng `range` ngày liên tiếp, kết thúc ở
 * `end`, không có trường của kỳ. Có `bucket`: các kỳ liên tiếp phủ `[from, end]`; `all` khi chưa có dữ liệu thì rỗng.
 */
export const TrendResponseSchema = z
  .object({
    metric: trendMetric,
    range: TrendRangeSchema,
    end: LocalDateSchema,
    bucket: TrendBucketSchema.optional(),
    /** Ngày đầu của khoảng; đi kèm `bucket`. */
    from: LocalDateSchema.optional(),
    /**
     * `ok` khi có ít nhất một ngày có số; `no_data` khi cả cửa sổ trống; `unsupported` theo cùng quy tắc với
     * `MetricStatus` (mọi ngày `null`).
     */
    status: MetricStatusSchema,
    points: z.array(TrendPointSchema),
    /**
     * Nền cá nhân tính tới `end` (dải `low`…`high`); `null` khi đang học, chỉ số không có nền, hoặc gộp theo tuần
     * trở lên (nền 28 ngày hiện tại không áp được cho trung bình của các kỳ cũ).
     */
    baseline: MetricBaselineSchema.nullable(),
    /** Lớp giai đoạn chu kỳ, chỉ có khi tài khoản có dữ liệu chu kỳ và điểm theo ngày. */
    cycle: z.array(TrendCyclePhaseSchema).optional(),
  })
  .superRefine((t, ctx) => {
    // `end` sai dạng đã có issue của LocalDateSchema; không so ngày để không ném lỗi.
    const validEnd = LocalDateSchema.safeParse(t.end).success;
    if (t.bucket !== undefined) {
      const { bucket, from } = t;
      if (from === undefined || (validEnd && from > t.end)) {
        ctx.addIssue({ code: "custom", message: "bucket cần from không sau end", path: ["from"] });
        return;
      }
      if (validEnd && t.points.length > 0) {
        const consecutive = t.points.every(
          (p, i) => p.date === (i === 0 ? trendPeriodStart(from, bucket) : nextTrendPeriod(t.points[i - 1]!.date, bucket)),
        );
        if (!consecutive || t.points.at(-1)!.date !== trendPeriodStart(t.end, bucket)) {
          ctx.addIssue({ code: "custom", message: "points phải là các kỳ liên tiếp phủ từ from tới end", path: ["points"] });
        }
      }
      if (t.points.some((p) => p.daysWithData === undefined || (p.daysWithData === 0) !== (p.value === null))) {
        ctx.addIssue({ code: "custom", message: "mỗi kỳ cần daysWithData, bằng 0 khi và chỉ khi không có số", path: ["points"] });
      }
    } else {
      if (t.range === "all" || t.range === 365) {
        ctx.addIssue({ code: "custom", message: "khoảng dài phải kèm bucket", path: ["bucket"] });
        return;
      }
      if (t.points.length !== t.range) {
        ctx.addIssue({ code: "custom", message: `points phải có đúng ${t.range} ngày`, path: ["points"] });
        return;
      }
      if (!validEnd) return;
      const start = addDays(t.end, -(t.range - 1));
      if (start === null || !t.points.every((p, i) => p.date === addDays(start, i))) {
        ctx.addIssue({ code: "custom", message: "points phải là các ngày liên tiếp tăng dần, kết thúc ở end", path: ["points"] });
      }
    }
    const hasValue = t.points.some((p) => p.value !== null);
    if ((t.status === "ok") !== hasValue) {
      ctx.addIssue({ code: "custom", message: "status ok khi và chỉ khi có ít nhất một ngày có số", path: ["status"] });
    }
    if (t.status !== "ok" && t.baseline !== null) {
      ctx.addIssue({ code: "custom", message: "không có dữ liệu thì không có nền", path: ["baseline"] });
    }
  })
  .meta({ id: "TrendResponse" });
export type TrendResponse = z.infer<typeof TrendResponseSchema>;
