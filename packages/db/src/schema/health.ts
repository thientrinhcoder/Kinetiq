// Ba mươi bốn bảng dữ liệu cá nhân: mỗi dòng thuộc đúng một người qua `user_id` (RLS bật ở migration sau).
// Cột chỉ số lấy theo docs/garmin-connect-data-catalog.md và mục 3 của
// docs/health-metrics-formula-spec.md: trường cần cho ba điểm số, màn hình Hôm nay và các màn Chỉ số;
// cột mới thêm bằng migration khi chuẩn hoá thêm trường. Đơn vị giữ như nguồn trả (giây, ms, nhịp/phút),
// trừ khối lượng: gam của Garmin đổi sang kg. Không có cột toạ độ hay địa danh nào.
import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  check,
  customType,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  time,
  timestamp,
  unique,
  uuid,
  type PgColumn,
} from "drizzle-orm/pg-core";
import { user } from "./auth.js";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

/** `bytea` đọc và ghi dưới dạng Buffer (drizzle-orm 0.45 chưa có kiểu dựng sẵn). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

/** Nguồn dữ liệu được hỗ trợ; thêm nguồn thì mở rộng danh sách và ràng buộc CHECK bằng migration. */
export const dataSources = ["garmin"] as const;
export type DataSource = (typeof dataSources)[number];

/**
 * Nguồn của một lần đo cơ thể: Garmin, hoặc `manual` khi người dùng tự nhập từ lần khám; trùng
 * `BodyMeasurementSource` của `@kinetiq/contracts`. Chỉ bảng `body_measurements` nhận `manual`.
 */
export const bodyMeasurementSources = ["garmin", "manual"] as const;
export type BodyMeasurementSourceValue = (typeof bodyMeasurementSources)[number];

/**
 * `backfill`: một khúc của lần nạp lịch sử lần đầu (`history_backfills`). `history`: một khúc của lần nạp thêm lịch
 * sử cũ do người dùng bấm (`history_extensions`); khúc này kéo ngày cũ nên không tính là đã cập nhật dữ liệu hôm nay.
 */
export const syncTriggers = ["schedule", "manual", "morning", "backfill", "history"] as const;
export type SyncTrigger = (typeof syncTriggers)[number];

export const syncStatuses = ["queued", "running", "succeeded", "failed"] as const;
export type SyncStatus = (typeof syncStatuses)[number];

/**
 * `invalid`: nguồn từ chối key ngay khi dán hoặc kiểm tra. `needs_reauth`: key từng `active` nay bị
 * nguồn từ chối (hết hạn, bị thu hồi); đồng bộ dừng tới khi người dùng dán key mới.
 */
export const connectionStatuses = ["unverified", "active", "invalid", "needs_reauth"] as const;
export type ConnectionStatus = (typeof connectionStatuses)[number];

/** Mã lỗi kết nối, trùng `SourceErrorCode` của `@kinetiq/contracts`. */
export const sourceErrorCodes = ["INVALID_KEY", "KEY_EXPIRED", "RATE_LIMITED", "UPSTREAM_UNAVAILABLE"] as const;
export type SourceErrorCodeValue = (typeof sourceErrorCodes)[number];

/** Trạng thái nạp lịch sử lần đầu; trùng `HistoryBackfillStatus` của `@kinetiq/contracts`. */
export const historyBackfillStatuses = ["pending", "running", "done", "failed"] as const;
export type HistoryBackfillStatusValue = (typeof historyBackfillStatuses)[number];

/**
 * Trạng thái nạp thêm lịch sử cũ; trùng `HistoryLoadStatus` của `@kinetiq/contracts`. `pending`: chờ tới lượt chạy kế
 * tiếp (`next_run_at`); `paused`, `cancelled`: người dùng dừng, dữ liệu đã nạp giữ nguyên.
 */
export const historyExtensionStatuses = ["pending", "running", "paused", "cancelled", "done", "failed"] as const;
export type HistoryExtensionStatusValue = (typeof historyExtensionStatuses)[number];

export const scoreKinds = ["recovery", "sleep", "strain", "training_status", "readiness"] as const;
export type ScoreKind = (typeof scoreKinds)[number];

/** `provisional`: nền có 7–13 ngày ("Tạm tính"); `full`: từ 14 ngày. Dưới 7 ngày thì không có điểm. */
export const scoreConfidences = ["provisional", "full"] as const;
export type ScoreConfidence = (typeof scoreConfidences)[number];

/** Giới tính trong hồ sơ; trùng `Sex` của `@kinetiq/contracts`. */
export const profileSexes = ["male", "female", "unspecified"] as const;
export type ProfileSex = (typeof profileSexes)[number];

/** Nền nhu cầu ngủ người dùng tự chỉnh, phút (Spec §5.1); trùng `SLEEP_NEED_BASE_RANGE` của contracts. */
export const sleepNeedBaseRange = { min: 390, max: 570 } as const;

/** Chiều cao người dùng nhập, cm; trùng `HEIGHT_CM_RANGE` của contracts. */
export const heightCmRange = { min: 100, max: 230 } as const;

/** Tình trạng hút thuốc trong hồ sơ; trùng `SmokingStatus` của `@kinetiq/contracts`. */
export const smokingStatuses = ["never", "former", "current", "unspecified"] as const;
export type SmokingStatusValue = (typeof smokingStatuses)[number];

/** Mục tiêu phút cường độ tuần người dùng đặt, phút; trùng `WEEKLY_INTENSITY_GOAL_RANGE` của contracts. */
export const weeklyIntensityGoalRange = { min: 30, max: 1500 } as const;

/** Mục tiêu thể lực trong hồ sơ; trùng `TrainingGoal` của `@kinetiq/contracts`. */
export const trainingGoals = ["maintain", "improve", "biohack"] as const;
export type TrainingGoalValue = (typeof trainingGoals)[number];

/** Mã chỉ số xét nghiệm trong danh mục; trùng `LabAnalyte` của `@kinetiq/contracts`. */
export const labAnalytes = [
  "glucose_fasting",
  "hba1c",
  "cholesterol_total",
  "ldl_c",
  "hdl_c",
  "triglycerides",
  "bp_systolic",
  "bp_diastolic",
  "uric_acid",
  "creatinine",
  "alt",
  "ast",
  "other",
] as const;
export type LabAnalyteValue = (typeof labAnalytes)[number];

/** Cách một kết quả xét nghiệm vào hệ thống; trùng `LabResultSource` của `@kinetiq/contracts`. */
export const labResultSources = ["manual", "photo"] as const;
export type LabResultSourceValue = (typeof labResultSources)[number];

/** `<cột> in ('a', 'b')` cho ràng buộc CHECK; giá trị là hằng trong mã nên ghép chuỗi an toàn. */
function oneOf(column: PgColumn, values: readonly string[]): SQL {
  return sql`${column} in (${sql.raw(values.map((v) => `'${v}'`).join(", "))})`;
}

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

const id = () => uuid("id").primaryKey().defaultRandom();

const source = () => text("source").notNull().default("garmin");

const timestamps = () => ({
  createdAt: timestamptz("created_at").notNull().defaultNow(),
  updatedAt: timestamptz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

/** Key API của nguồn, mã hoá AES-256-GCM; `encrypted_key` gồm bản mã nối với auth tag 16 byte. */
export const sourceConnections = pgTable(
  "source_connections",
  {
    id: id(),
    userId: userId(),
    source: source(),
    status: text("status").notNull().default("unverified"),
    encryptedKey: bytea("encrypted_key").notNull(),
    keyIv: bytea("key_iv").notNull(),
    /** Lần gần nhất gọi thử nguồn bằng key này; null là chưa kiểm tra. */
    lastCheckedAt: timestamptz("last_checked_at"),
    /** Mã lỗi của lần kiểm tra hoặc đồng bộ gần nhất; null khi lần đó thành công hoặc chưa kiểm tra. */
    lastErrorCode: text("last_error_code"),
    ...timestamps(),
  },
  (t) => [
    unique("source_connections_user_source_key").on(t.userId, t.source),
    check("source_connections_source_check", oneOf(t.source, dataSources)),
    check("source_connections_status_check", oneOf(t.status, connectionStatuses)),
    check("source_connections_last_error_code_check", oneOf(t.lastErrorCode, sourceErrorCodes)),
  ],
);

export const syncRuns = pgTable(
  "sync_runs",
  {
    id: id(),
    userId: userId(),
    source: source(),
    trigger: text("trigger").notNull(),
    status: text("status").notNull().default("queued"),
    requestedAt: timestamptz("requested_at").notNull().defaultNow(),
    startedAt: timestamptz("started_at"),
    finishedAt: timestamptz("finished_at"),
    errorMessage: text("error_message"),
    ...timestamps(),
  },
  (t) => [
    index("sync_runs_user_requested_idx").on(t.userId, t.requestedAt.desc()),
    check("sync_runs_source_check", oneOf(t.source, dataSources)),
    check("sync_runs_trigger_check", oneOf(t.trigger, syncTriggers)),
    check("sync_runs_status_check", oneOf(t.status, syncStatuses)),
    check(
      "sync_runs_finished_after_started_check",
      sql`${t.finishedAt} is null or ${t.startedAt} is null or ${t.finishedAt} >= ${t.startedAt}`,
    ),
  ],
);

/**
 * Nạp lịch sử lần đầu của một nguồn: cửa sổ cố định `[window_from, window_to]` (28 ngày) chia khúc
 * 7 ngày, kéo lần lượt từ ngày cũ nhất. `next_chunk_from` là điểm dừng: ngày đầu của khúc chưa xong,
 * null khi đã xong hết. Tách khỏi `source_connections` để ngắt kết nối (xoá key) không làm mất tiến độ.
 */
export const historyBackfills = pgTable(
  "history_backfills",
  {
    id: id(),
    userId: userId(),
    source: source(),
    status: text("status").notNull().default("pending"),
    windowFrom: date("window_from", { mode: "string" }).notNull(),
    windowTo: date("window_to", { mode: "string" }).notNull(),
    daysTotal: integer("days_total").notNull(),
    daysLoaded: integer("days_loaded").notNull().default(0),
    chunkDays: integer("chunk_days").notNull().default(7),
    nextChunkFrom: date("next_chunk_from", { mode: "string" }),
    /** Số lần chạy (gồm lần tiếp tục sau khi bị ngắt). */
    attempts: integer("attempts").notNull().default(0),
    /** Lời tiếng Việt của lần chạy lỗi gần nhất; xoá khi chạy lại. */
    lastError: text("last_error"),
    /** `sync_runs` của khúc gần nhất. */
    lastRunId: uuid("last_run_id"),
    startedAt: timestamptz("started_at"),
    finishedAt: timestamptz("finished_at"),
    ...timestamps(),
  },
  (t) => [
    unique("history_backfills_user_source_key").on(t.userId, t.source),
    check("history_backfills_source_check", oneOf(t.source, dataSources)),
    check("history_backfills_status_check", oneOf(t.status, historyBackfillStatuses)),
    check("history_backfills_window_check", sql`${t.windowTo} >= ${t.windowFrom}`),
    check("history_backfills_days_total_check", sql`${t.daysTotal} = ${t.windowTo} - ${t.windowFrom} + 1`),
    check("history_backfills_chunk_days_check", sql`${t.chunkDays} between 1 and 30`),
    check("history_backfills_days_loaded_check", sql`${t.daysLoaded} between 0 and ${t.daysTotal}`),
    check(
      "history_backfills_cursor_check",
      sql`(${t.nextChunkFrom} is null) = (${t.daysLoaded} = ${t.daysTotal}) and (${t.nextChunkFrom} is null or ${t.nextChunkFrom} between ${t.windowFrom} and ${t.windowTo})`,
    ),
    check("history_backfills_done_check", sql`${t.status} <> 'done' or ${t.nextChunkFrom} is null`),
  ],
);

/**
 * Nạp thêm lịch sử cũ hơn cửa sổ lần đầu, chỉ khi người dùng bấm. Cửa sổ `[window_from, window_to]` kéo từ ngày mới
 * nhất về ngày cũ nhất; `next_chunk_to` là điểm dừng: ngày cuối của khúc chưa xong, null khi đã tới `window_from`.
 * `revision` tăng mỗi lần người dùng bắt đầu, tạm dừng, tiếp tục hay huỷ, nên job hẹn từ lượt cũ tự thôi.
 */
export const historyExtensions = pgTable(
  "history_extensions",
  {
    id: id(),
    userId: userId(),
    source: source(),
    status: text("status").notNull().default("pending"),
    windowFrom: date("window_from", { mode: "string" }).notNull(),
    windowTo: date("window_to", { mode: "string" }).notNull(),
    daysTotal: integer("days_total").notNull(),
    daysLoaded: integer("days_loaded").notNull().default(0),
    chunkDays: integer("chunk_days").notNull().default(7),
    nextChunkTo: date("next_chunk_to", { mode: "string" }),
    /** Số ngày liền nhau ở phía cũ nhất đã kéo mà nguồn không có dữ liệu. */
    emptyDays: integer("empty_days").notNull().default(0),
    /** `true` khi dừng vì nguồn không còn dữ liệu cũ hơn, trước khi tới `window_from`. */
    sourceExhausted: boolean("source_exhausted").notNull().default(false),
    revision: integer("revision").notNull().default(1),
    /** Số lần lỗi tạm liền nhau (429, nguồn bận); về 0 khi một khúc thành công. */
    failures: integer("failures").notNull().default(0),
    /** Lời tiếng Việt của lần dừng gần nhất vì lỗi hoặc vì phải chờ nguồn. */
    lastError: text("last_error"),
    lastRunId: uuid("last_run_id"),
    /** Giờ dự kiến của phần kế tiếp khi `pending`. */
    nextRunAt: timestamptz("next_run_at"),
    startedAt: timestamptz("started_at"),
    finishedAt: timestamptz("finished_at"),
    ...timestamps(),
  },
  (t) => [
    unique("history_extensions_user_source_key").on(t.userId, t.source),
    check("history_extensions_source_check", oneOf(t.source, dataSources)),
    check("history_extensions_status_check", oneOf(t.status, historyExtensionStatuses)),
    check("history_extensions_window_check", sql`${t.windowTo} >= ${t.windowFrom}`),
    check("history_extensions_days_total_check", sql`${t.daysTotal} = ${t.windowTo} - ${t.windowFrom} + 1`),
    check("history_extensions_chunk_days_check", sql`${t.chunkDays} between 1 and 30`),
    check(
      "history_extensions_cursor_check",
      sql`case when ${t.nextChunkTo} is null then ${t.daysLoaded} = ${t.daysTotal} else ${t.nextChunkTo} between ${t.windowFrom} and ${t.windowTo} and ${t.daysLoaded} = ${t.windowTo} - ${t.nextChunkTo} end`,
    ),
    check("history_extensions_done_check", sql`${t.status} <> 'done' or ${t.nextChunkTo} is null or ${t.sourceExhausted}`),
    check("history_extensions_counts_check", sql`${t.emptyDays} >= 0 and ${t.failures} >= 0 and ${t.revision} >= 1`),
  ],
);

/** Payload nguồn lưu nguyên bản trước khi chuẩn hoá; tính lại lịch sử điểm số đọc từ đây. */
export const rawPayloads = pgTable(
  "raw_payloads",
  {
    id: id(),
    userId: userId(),
    source: source(),
    /** Tên endpoint của nguồn, ví dụ `sleep-daily`, `heart-rate-daily`, `activities-search`. */
    endpoint: text("endpoint").notNull(),
    /** Khoảng ngày lịch (giờ Asia/Saigon) đã yêu cầu, gồm cả hai đầu. */
    windowStart: date("window_start", { mode: "string" }).notNull(),
    windowEnd: date("window_end", { mode: "string" }).notNull(),
    payload: jsonb("payload").notNull(),
    /** SHA-256 hex của payload, để bỏ qua chuẩn hoá khi nội dung không đổi. */
    payloadHash: text("payload_hash").notNull(),
    fetchedAt: timestamptz("fetched_at").notNull().defaultNow(),
    ...timestamps(),
  },
  (t) => [
    unique("raw_payloads_natural_key").on(t.userId, t.source, t.endpoint, t.windowStart),
    // Đích của khoá ngoại ghép (user_id, raw_payload_id) ở các bảng chuẩn hoá.
    unique("raw_payloads_user_id_id_key").on(t.userId, t.id),
    check("raw_payloads_source_check", oneOf(t.source, dataSources)),
    check("raw_payloads_window_check", sql`${t.windowEnd} >= ${t.windowStart}`),
  ],
);

/**
 * Khoá ngoại ghép tới `raw_payloads (user_id, id)`: dòng chuẩn hoá chỉ trỏ được tới bản thô của
 * chính người đó. NO ACTION: không xoá lẻ bản thô đang được dùng; xoá user thì cascade cả hai phía.
 */
function rawPayloadReference(name: string, columns: { userId: PgColumn; rawPayloadId: PgColumn }) {
  return foreignKey({
    name,
    columns: [columns.userId, columns.rawPayloadId],
    foreignColumns: [rawPayloads.userId, rawPayloads.id],
  });
}

const rawPayloadId = () => uuid("raw_payload_id");

/** Chỉ số theo ngày sinh lý: `metric_date` là ngày lịch (giờ Asia/Saigon) của lần thức dậy. */
export const dailyMetrics = pgTable(
  "daily_metrics",
  {
    id: id(),
    userId: userId(),
    source: source(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    /** HRV trung bình đêm qua (rMSSD), đầu vào chính của Hồi phục. */
    hrvNightAvgMs: real("hrv_night_avg_ms"),
    restingHrBpm: integer("resting_hr_bpm"),
    minHrBpm: integer("min_hr_bpm"),
    maxHrBpm: integer("max_hr_bpm"),
    steps: integer("steps"),
    intensityMinutesModerate: integer("intensity_minutes_moderate"),
    intensityMinutesVigorous: integer("intensity_minutes_vigorous"),
    /** Stress trung bình ngày, 0–100. */
    stressAvg: integer("stress_avg"),
    /** Body Battery cao nhất, thấp nhất, gần nhất trong ngày; chỉ hiển thị, không vào công thức. */
    bodyBatteryMax: integer("body_battery_max"),
    bodyBatteryMin: integer("body_battery_min"),
    bodyBatteryLatest: integer("body_battery_latest"),
    /**
     * Tổng ngủ trưa (giây) của ngày **không có giấc ngủ chính**; ngày có giấc ngủ chính thì ngủ trưa
     * nằm ở `sleeps.nap_seconds` và cột này để null.
     */
    napSeconds: integer("nap_seconds"),
    // --- sinh hoạt (`daily-summaries`) ---
    stepsGoal: integer("steps_goal"),
    /** Quãng đường đi bộ cả ngày, mét. */
    distanceM: real("distance_m"),
    floorsUp: real("floors_up"),
    floorsDown: real("floors_down"),
    kcalActive: integer("kcal_active"),
    kcalResting: integer("kcal_resting"),
    kcalTotal: integer("kcal_total"),
    /** Mục tiêu phút vận động trong tuần. */
    intensityMinutesGoal: integer("intensity_minutes_goal"),
    waterMl: integer("water_ml"),
    waterGoalMl: integer("water_goal_ml"),
    // --- stress của Garmin (`daily-summaries`, dự phòng `daily-stress`), thời lượng đổi sang giây ---
    stressMax: integer("stress_max"),
    stressRestSeconds: integer("stress_rest_seconds"),
    stressLowSeconds: integer("stress_low_seconds"),
    stressMediumSeconds: integer("stress_medium_seconds"),
    stressHighSeconds: integer("stress_high_seconds"),
    stressActivitySeconds: integer("stress_activity_seconds"),
    stressUncategorizedSeconds: integer("stress_uncategorized_seconds"),
    /** Nhãn thô của Garmin, ví dụ `BALANCED`, `STRESSFUL`. */
    stressQualifier: text("stress_qualifier"),
    // --- Body Battery ---
    bodyBatteryCharged: integer("body_battery_charged"),
    bodyBatteryDrained: integer("body_battery_drained"),
    /** Sự kiện ảnh hưởng Body Battery: `[{ type, startAt, durationSec, impact }]`, null khi nguồn không trả. */
    bodyBatteryEvents: jsonb("body_battery_events").$type<BodyBatteryEventRow[]>(),
    // --- nhịp thở ban ngày ---
    respAvgBrpm: real("resp_avg_brpm"),
    respMinBrpm: real("resp_min_brpm"),
    respMaxBrpm: real("resp_max_brpm"),
    // --- nhịp tim (`heart-rate-daily`) ---
    restingHr7dBpm: integer("resting_hr_7d_bpm"),
    /** Ngưỡng cảnh báo nhịp cao bất thường; các mốc vượt ngưỡng nằm ở `day_series` kind `hr_abnormal`. */
    abnormalHrThresholdBpm: integer("abnormal_hr_threshold_bpm"),
    // --- HRV của Garmin (`hrv-daily`) ---
    hrvNight5minHighMs: real("hrv_night_5min_high_ms"),
    hrvWeeklyAvgMs: real("hrv_weekly_avg_ms"),
    hrvBaselineLowUpperMs: real("hrv_baseline_low_upper_ms"),
    hrvBaselineBalancedLowMs: real("hrv_baseline_balanced_low_ms"),
    hrvBaselineBalancedUpperMs: real("hrv_baseline_balanced_upper_ms"),
    hrvStatus: text("hrv_status"),
    // --- SpO2 ngày (`spo2-daily`, dự phòng `daily-summaries.pulseOx`) ---
    spo2AvgPct: real("spo2_avg_pct"),
    spo2MinPct: real("spo2_min_pct"),
    spo2LatestPct: real("spo2_latest_pct"),
    spo2SleepAvgPct: real("spo2_sleep_avg_pct"),
    spo2Avg7dPct: real("spo2_avg_7d_pct"),
    // --- nhu cầu ngủ và nhịp sinh học của Garmin (`sleep-daily`, có cả ngày không có giấc ngủ chính) ---
    sleepNeedBaselineMin: integer("sleep_need_baseline_min"),
    sleepNeedActualMin: integer("sleep_need_actual_min"),
    sleepNeedNextMin: integer("sleep_need_next_min"),
    /** Khung giờ nên đi ngủ, phút từ 00:00 giờ địa phương của Garmin. */
    bedtimeWindowStartMin: integer("bedtime_window_start_min"),
    bedtimeWindowEndMin: integer("bedtime_window_end_min"),
    circadianWindowStartMin: integer("circadian_window_start_min"),
    circadianWindowMidpointMin: integer("circadian_window_midpoint_min"),
    circadianWindowEndMin: integer("circadian_window_end_min"),
    circadianLastMidpointMin: integer("circadian_last_midpoint_min"),
    circadianStatus: text("circadian_status"),
    ...timestamps(),
  },
  (t) => [
    unique("daily_metrics_natural_key").on(t.userId, t.source, t.metricDate),
    rawPayloadReference("daily_metrics_raw_payload_fk", t),
    check("daily_metrics_source_check", oneOf(t.source, dataSources)),
    check("daily_metrics_nap_seconds_check", sql`${t.napSeconds} is null or ${t.napSeconds} >= 0`),
  ],
);

/** Giấc ngủ chính của đêm, gán cho ngày thức dậy; ngủ trưa trong ngày gộp vào `nap_seconds`. */
export const sleeps = pgTable(
  "sleeps",
  {
    id: id(),
    userId: userId(),
    source: source(),
    sleepDate: date("sleep_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    sleepStart: timestamptz("sleep_start").notNull(),
    sleepEnd: timestamptz("sleep_end").notNull(),
    asleepSeconds: integer("asleep_seconds").notNull(),
    deepSeconds: integer("deep_seconds"),
    lightSeconds: integer("light_seconds"),
    remSeconds: integer("rem_seconds"),
    awakeSeconds: integer("awake_seconds"),
    awakeCount: integer("awake_count"),
    avgRespirationBrpm: real("avg_respiration_brpm"),
    avgSpo2Pct: real("avg_spo2_pct"),
    napSeconds: integer("nap_seconds"),
    /** Điểm ngủ của nguồn (Garmin Sleep Score), chỉ hiển thị đối chiếu. */
    vendorScore: integer("vendor_score"),
    unmeasurableSeconds: integer("unmeasurable_seconds"),
    avgHrBpm: real("avg_hr_bpm"),
    minRespirationBrpm: real("min_respiration_brpm"),
    maxRespirationBrpm: real("max_respiration_brpm"),
    minSpo2Pct: real("min_spo2_pct"),
    maxSpo2Pct: real("max_spo2_pct"),
    /** Nhịp tim trung bình trong lúc đo SpO2 khi ngủ. */
    spo2AvgHrBpm: real("spo2_avg_hr_bpm"),
    /** Stress trung bình khi ngủ của Garmin, 0–100. */
    avgStress: real("avg_stress"),
    deepPct: real("deep_pct"),
    lightPct: real("light_pct"),
    remPct: real("rem_pct"),
    ...timestamps(),
  },
  (t) => [
    unique("sleeps_natural_key").on(t.userId, t.source, t.sleepDate),
    rawPayloadReference("sleeps_raw_payload_fk", t),
    check("sleeps_source_check", oneOf(t.source, dataSources)),
    check("sleeps_window_check", sql`${t.sleepEnd} > ${t.sleepStart}`),
    check("sleeps_asleep_seconds_check", sql`${t.asleepSeconds} >= 0`),
  ],
);

/** Chuỗi nhịp tim trong ngày (Garmin: 2 phút một mẫu), đầu vào của Strain. */
export const hrSamples = pgTable(
  "hr_samples",
  {
    userId: userId(),
    source: source(),
    ts: timestamptz("ts").notNull(),
    bpm: integer("bpm").notNull(),
    rawPayloadId: rawPayloadId(),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ name: "hr_samples_pkey", columns: [t.userId, t.source, t.ts] }),
    rawPayloadReference("hr_samples_raw_payload_fk", t),
    check("hr_samples_source_check", oneOf(t.source, dataSources)),
    check("hr_samples_bpm_check", sql`${t.bpm} > 0`),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: id(),
    userId: userId(),
    source: source(),
    /** Mã buổi tập phía nguồn (Garmin `activityId`), lưu dạng chuỗi cho mọi nguồn. */
    sourceActivityId: text("source_activity_id").notNull(),
    rawPayloadId: rawPayloadId(),
    activityType: text("activity_type").notNull(),
    name: text("name"),
    startAt: timestamptz("start_at").notNull(),
    durationSeconds: real("duration_seconds").notNull(),
    distanceM: real("distance_m"),
    avgHrBpm: integer("avg_hr_bpm"),
    maxHrBpm: integer("max_hr_bpm"),
    /** Thời gian trong năm vùng nhịp tim, dùng cho Strain dự phòng khi thiếu chuỗi nhịp tim. */
    hrZone1Seconds: real("hr_zone_1_seconds"),
    hrZone2Seconds: real("hr_zone_2_seconds"),
    hrZone3Seconds: real("hr_zone_3_seconds"),
    hrZone4Seconds: real("hr_zone_4_seconds"),
    hrZone5Seconds: real("hr_zone_5_seconds"),
    ...timestamps(),
  },
  (t) => [
    unique("activities_natural_key").on(t.userId, t.source, t.sourceActivityId),
    index("activities_user_start_idx").on(t.userId, t.startAt),
    rawPayloadReference("activities_raw_payload_fk", t),
    check("activities_source_check", oneOf(t.source, dataSources)),
    check("activities_duration_check", sql`${t.durationSeconds} >= 0`),
  ],
);

/** Điểm số theo ngày sinh lý, không gắn nguồn; mỗi phiên bản công thức một dòng riêng. */
export const scores = pgTable(
  "scores",
  {
    id: id(),
    userId: userId(),
    scoreDate: date("score_date", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    /**
     * Hồi phục, Giấc ngủ: 0–100; Strain: 0–21. Lưu số thực, chỉ làm tròn khi hiển thị. `null` khi ngày có
     * dòng nhưng không tính được điểm (ví dụ Hồi phục thiếu HRV), lý do nằm ở `components.flags`.
     */
    value: numeric("value", { mode: "number" }),
    /** Phiên bản công thức dạng semver, ví dụ `1.0.0`. */
    algoVersion: text("algo_version").notNull(),
    /** `provisional` (nền 7–13 ngày), `full`; `null` khi không có điểm hoặc nền còn đang học (n < 7). */
    confidence: text("confidence"),
    /**
     * Thành phần lúc tính (đầu vào, trọng số, cờ chất lượng `flags`) để lời giải thích luôn khớp điểm
     * đã lưu, kể cả khi dữ liệu về muộn sau đó. Hình dạng do `@kinetiq/scoring` quyết định.
     */
    components: jsonb("components").$type<Record<string, unknown>>().notNull().default({}),
    ...timestamps(),
  },
  (t) => [
    unique("scores_natural_key").on(t.userId, t.scoreDate, t.kind, t.algoVersion),
    check("scores_kind_check", oneOf(t.kind, scoreKinds)),
    check("scores_confidence_check", oneOf(t.confidence, scoreConfidences)),
    check(
      "scores_value_range_check",
      sql`${t.value} >= 0 and ${t.value} <= case when ${t.kind} = 'strain' then 21 else 100 end`,
    ),
  ],
);

export const notificationPrefs = pgTable("notification_prefs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /**
   * Giờ đồng bộ và sinh khuyến nghị buổi sáng (giờ Asia/Saigon): lượt đồng bộ chạy đúng giờ này, job sinh khuyến nghị
   * xếp ngay sau lượt đó và tin Telegram gửi khi sinh xong. Trùng `DEFAULT_MORNING_TIME` của contracts.
   */
  morningTime: time("morning_time").notNull().default("06:25"),
  telegramEnabled: boolean("telegram_enabled").notNull().default(false),
  /** Giờ nhắc ghi nhật ký cuối ngày (giờ Asia/Ho_Chi_Minh); từ giờ này tới 03:59 form tự hiện. */
  journalReminderTime: time("journal_reminder_time").notNull().default("22:00"),
  /** Có tự hiện form nhật ký và thẻ điền bù khi mở app hay không. */
  journalAutoPrompt: boolean("journal_auto_prompt").notNull().default(true),
  /** Giờ sinh tổng kết tuần vào Chủ nhật (giờ Asia/Ho_Chi_Minh). */
  weeklySummaryTime: time("weekly_summary_time").notNull().default("21:00"),
  ...timestamps(),
});

/**
 * Hồ sơ cho công thức điểm, mỗi người một dòng; chưa có dòng thì API trả mặc định (năm sinh null,
 * giới tính `unspecified`, nền ngủ null) và công thức dùng giá trị mặc định của Spec §11.
 * Năm sinh chặn trên theo năm hiện tại giờ Asia/Ho_Chi_Minh: chỉ tăng theo thời gian nên dòng đã ghi
 * không bao giờ trở nên sai ràng buộc.
 */
export const profiles = pgTable(
  "profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    birthYear: integer("birth_year"),
    sex: text("sex").notNull().default("unspecified"),
    sleepNeedBaseMin: integer("sleep_need_base_min"),
    /** Chiều cao (cm), null khi chưa nhập; chưa vào công thức điểm nào. */
    heightCm: real("height_cm"),
    smokingStatus: text("smoking_status").notNull().default("unspecified"),
    /** Năm bỏ thuốc; chỉ có khi `smoking_status = 'former'`. Lưu năm để khỏi phải sửa theo thời gian. */
    smokingQuitYear: integer("smoking_quit_year"),
    /** Mục tiêu phút cường độ tuần (vùng 2–5 của buổi tập); null khi chưa đặt, công thức dùng 150 phút. */
    weeklyIntensityGoalMin: integer("weekly_intensity_goal_min"),
    /** Mục tiêu thể lực, quyết định vùng tim được khuyên tập. */
    trainingGoal: text("training_goal").notNull().default("maintain"),
    ...timestamps(),
  },
  (t) => [
    check(
      "profiles_birth_year_check",
      sql`${t.birthYear} between 1900 and extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::int`,
    ),
    check("profiles_sex_check", oneOf(t.sex, profileSexes)),
    check(
      "profiles_sleep_need_base_min_check",
      sql`${t.sleepNeedBaseMin} between ${sql.raw(String(sleepNeedBaseRange.min))} and ${sql.raw(String(sleepNeedBaseRange.max))}`,
    ),
    check(
      "profiles_height_cm_check",
      sql`${t.heightCm} between ${sql.raw(String(heightCmRange.min))} and ${sql.raw(String(heightCmRange.max))}`,
    ),
    check("profiles_smoking_status_check", oneOf(t.smokingStatus, smokingStatuses)),
    check(
      "profiles_smoking_quit_year_check",
      sql`${t.smokingQuitYear} between 1900 and extract(year from (now() at time zone 'Asia/Ho_Chi_Minh'))::int`,
    ),
    check(
      "profiles_smoking_quit_year_former_check",
      sql`${t.smokingQuitYear} is null or ${t.smokingStatus} = 'former'`,
    ),
    check(
      "profiles_weekly_intensity_goal_min_check",
      sql`${t.weeklyIntensityGoalMin} between ${sql.raw(String(weeklyIntensityGoalRange.min))} and ${sql.raw(String(weeklyIntensityGoalRange.max))}`,
    ),
    check("profiles_training_goal_check", oneOf(t.trainingGoal, trainingGoals)),
  ],
);

/**
 * Khoảng nhịp/phút hợp lý của hồ sơ nhịp tim nguồn, gồm hai đầu; trùng `HR_PROFILE_BPM_RANGES` của
 * `@kinetiq/sources` (chuẩn hoá đổi giá trị ngoài khoảng thành null nên không bao giờ chạm CHECK).
 */
export const hrProfileBpmRanges = {
  hrMax: { min: 100, max: 240 },
  hrRest: { min: 25, max: 120 },
  lthr: { min: 80, max: 240 },
  zoneFloor: { min: 30, max: 240 },
} as const;

/** `<cột> is null or <cột> between min and max`; số là hằng trong mã nên ghép chuỗi an toàn. */
function bpmBetween(column: PgColumn, range: { min: number; max: number }): SQL {
  return sql`${column} is null or ${column} between ${sql.raw(String(range.min))} and ${sql.raw(String(range.max))}`;
}

/**
 * Hồ sơ nhịp tim người dùng đặt trên nguồn (Garmin `heart-rate-zones`, bộ `DEFAULT` hoặc bộ chung), mỗi
 * người một dòng cho mỗi nguồn, upsert mỗi lần đồng bộ. HRmax và mốc vùng là đầu vào Strain (Spec §6.1)
 * và vùng khuyến nghị (Spec §8); thiếu thì tầng tính điểm dùng mặc định. Mọi cột bpm cho phép null.
 */
export const sourceHrProfiles = pgTable(
  "source_hr_profiles",
  {
    userId: userId(),
    source: source(),
    hrMaxUsedBpm: integer("hr_max_used_bpm"),
    hrRestUsedBpm: integer("hr_rest_used_bpm"),
    /** Nhịp ngưỡng lactate (Garmin chia vùng theo LTHR khi `trainingMethod = LACTATE_THRESHOLD`). */
    lthrBpm: integer("lthr_bpm"),
    /** Mốc dưới vùng 1–5, tăng dần. */
    zone1FloorBpm: integer("zone1_floor_bpm"),
    zone2FloorBpm: integer("zone2_floor_bpm"),
    zone3FloorBpm: integer("zone3_floor_bpm"),
    zone4FloorBpm: integer("zone4_floor_bpm"),
    zone5FloorBpm: integer("zone5_floor_bpm"),
    /** Cách Garmin chia vùng, ví dụ `LACTATE_THRESHOLD`, `HR_RESERVE`, `HR_MAX`. */
    trainingMethod: text("training_method"),
    rawPayloadId: rawPayloadId(),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ name: "source_hr_profiles_pkey", columns: [t.userId, t.source] }),
    rawPayloadReference("source_hr_profiles_raw_payload_fk", t),
    check("source_hr_profiles_source_check", oneOf(t.source, dataSources)),
    check("source_hr_profiles_hr_max_check", bpmBetween(t.hrMaxUsedBpm, hrProfileBpmRanges.hrMax)),
    check("source_hr_profiles_hr_rest_check", bpmBetween(t.hrRestUsedBpm, hrProfileBpmRanges.hrRest)),
    check("source_hr_profiles_lthr_check", bpmBetween(t.lthrBpm, hrProfileBpmRanges.lthr)),
    check(
      "source_hr_profiles_zone_floor_check",
      sql.join(
        [t.zone1FloorBpm, t.zone2FloorBpm, t.zone3FloorBpm, t.zone4FloorBpm, t.zone5FloorBpm].map(
          (c) => sql`(${bpmBetween(c, hrProfileBpmRanges.zoneFloor)})`,
        ),
        sql` and `,
      ),
    ),
    // Hai mốc liền nhau cùng có giá trị thì mốc sau lớn hơn (null ở giữa thì bỏ qua cặp đó).
    check(
      "source_hr_profiles_zone_order_check",
      sql`(${t.zone2FloorBpm} is null or ${t.zone1FloorBpm} is null or ${t.zone2FloorBpm} > ${t.zone1FloorBpm}) and (${t.zone3FloorBpm} is null or ${t.zone2FloorBpm} is null or ${t.zone3FloorBpm} > ${t.zone2FloorBpm}) and (${t.zone4FloorBpm} is null or ${t.zone3FloorBpm} is null or ${t.zone4FloorBpm} > ${t.zone3FloorBpm}) and (${t.zone5FloorBpm} is null or ${t.zone4FloorBpm} is null or ${t.zone5FloorBpm} > ${t.zone4FloorBpm})`,
    ),
  ],
);

/** Một sự kiện Body Battery của Garmin (`daily_metrics.body_battery_events`). */
export interface BodyBatteryEventRow {
  /** Nhãn thô của Garmin, ví dụ `SLEEP`, `ACTIVITY`, `STRESS`. */
  type: string;
  /** ISO UTC. */
  startAt: string;
  durationSec: number | null;
  /** Điểm thay đổi, âm là tiêu. */
  impact: number | null;
}

/**
 * Loại chuỗi trong ngày: `hrv` (HRV đêm, ms, 5 phút một mẫu), `body_battery` (mức 0–100 của Garmin),
 * `spo2` (SpO2 trung bình theo giờ, %), `hr_abnormal` (mốc nhịp tim vượt ngưỡng bất thường, nhịp/phút),
 * `nap` (mỗi giấc ngủ trưa một cặp `[phút bắt đầu, phút kết thúc]` theo giờ Việt Nam của ngày bắt đầu giấc).
 */
export const daySeriesKinds = ["hrv", "body_battery", "spo2", "hr_abnormal", "nap"] as const;
export type DaySeriesKind = (typeof daySeriesKinds)[number];

/** Một điểm của chuỗi: `[phút từ 00:00 giờ Việt Nam của metric_date, giá trị | null]`; âm là trước nửa đêm. */
export type DaySeriesPoint = [minute: number, value: number | null];

/**
 * Chuỗi trong ngày theo ngày, mỗi (ngày, loại) một dòng, điểm lưu dạng mảng `jsonb` thay vì mỗi mẫu một
 * dòng. Phút tăng dần, không trùng; khoảng `-1440…2880` khớp `IntradaySeriesSchema` của contracts.
 */
export const daySeries = pgTable(
  "day_series",
  {
    id: id(),
    userId: userId(),
    source: source(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    rawPayloadId: rawPayloadId(),
    points: jsonb("points").$type<DaySeriesPoint[]>().notNull(),
    ...timestamps(),
  },
  (t) => [
    unique("day_series_natural_key").on(t.userId, t.source, t.metricDate, t.kind),
    rawPayloadReference("day_series_raw_payload_fk", t),
    check("day_series_source_check", oneOf(t.source, dataSources)),
    check("day_series_kind_check", oneOf(t.kind, daySeriesKinds)),
    check("day_series_points_check", sql`jsonb_typeof(${t.points}) = 'array'`),
  ],
);

/** Một đoạn của `splitSummaries` (chạy, đi bộ, đứng…); số vắng là null. */
export interface ActivitySplitRow {
  type: string | null;
  durationSec: number | null;
  distanceM: number | null;
  avgSpeedMps: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgPowerW: number | null;
  avgCadence: number | null;
  elevationGainM: number | null;
  kcal: number | null;
}

/** Thời gian tốt nhất của một cự ly (`fastestSplit_<mét>`). */
export interface ActivityBestSplitRow {
  distanceM: number;
  durationSec: number;
}

/** Một nhóm bài sức mạnh (`summarizedExerciseSets`); khối lượng đổi gam sang kg. */
export interface ActivityStrengthSetRow {
  category: string;
  subCategory: string | null;
  sets: number | null;
  reps: number | null;
  maxWeightKg: number | null;
  volumeKg: number | null;
}

/**
 * Chi tiết một buổi tập, mỗi `activities` một dòng (cùng khoá tự nhiên, xoá theo buổi tập). Gộp
 * `activities-search` với `activity-detail` (`summaryDTO`, `splitSummaries`) khi đã kéo chi tiết
 * (`detail_fetched`). Không có toạ độ, địa danh hay đường chạy.
 */
export const activityDetails = pgTable(
  "activity_details",
  {
    id: id(),
    userId: userId(),
    source: source(),
    sourceActivityId: text("source_activity_id").notNull(),
    rawPayloadId: rawPayloadId(),
    /** Bằng `activities.start_at`; dùng để xoá và băm theo khoảng ngày. */
    startAt: timestamptz("start_at").notNull(),
    /** Đã có bản thô `activity-detail` của buổi này. */
    detailFetched: boolean("detail_fetched").notNull().default(false),
    isPr: boolean("is_pr"),
    lapCount: integer("lap_count"),
    movingSeconds: real("moving_seconds"),
    elapsedSeconds: real("elapsed_seconds"),
    speedAvgMps: real("speed_avg_mps"),
    speedMaxMps: real("speed_max_mps"),
    gapMps: real("gap_mps"),
    hrMinBpm: integer("hr_min_bpm"),
    powerAvgW: real("power_avg_w"),
    powerMaxW: real("power_max_w"),
    powerNormW: real("power_norm_w"),
    powerZone1Seconds: real("power_zone_1_seconds"),
    powerZone2Seconds: real("power_zone_2_seconds"),
    powerZone3Seconds: real("power_zone_3_seconds"),
    powerZone4Seconds: real("power_zone_4_seconds"),
    powerZone5Seconds: real("power_zone_5_seconds"),
    cadenceAvgSpm: real("cadence_avg_spm"),
    cadenceMaxSpm: real("cadence_max_spm"),
    groundContactMs: real("ground_contact_ms"),
    verticalOscillationCm: real("vertical_oscillation_cm"),
    verticalRatioPct: real("vertical_ratio_pct"),
    strideLengthCm: real("stride_length_cm"),
    elevationGainM: real("elevation_gain_m"),
    elevationLossM: real("elevation_loss_m"),
    elevationMinM: real("elevation_min_m"),
    elevationMaxM: real("elevation_max_m"),
    teAerobic: real("te_aerobic"),
    teAnaerobic: real("te_anaerobic"),
    teLabel: text("te_label"),
    vendorLoad: real("vendor_load"),
    kcal: real("kcal"),
    kcalBmr: real("kcal_bmr"),
    intensityMinutesModerate: integer("intensity_minutes_moderate"),
    intensityMinutesVigorous: integer("intensity_minutes_vigorous"),
    bodyBatteryDelta: integer("body_battery_delta"),
    waterLossMl: real("water_loss_ml"),
    staminaBeginPct: real("stamina_begin_pct"),
    staminaEndPct: real("stamina_end_pct"),
    staminaMinPct: real("stamina_min_pct"),
    impactLoad: real("impact_load"),
    tempAvgC: real("temp_avg_c"),
    tempMinC: real("temp_min_c"),
    tempMaxC: real("temp_max_c"),
    recoveryHrBpm: integer("recovery_hr_bpm"),
    rpe: integer("rpe"),
    feel: integer("feel"),
    compliancePct: real("compliance_pct"),
    totalSets: integer("total_sets"),
    totalReps: integer("total_reps"),
    splits: jsonb("splits").$type<ActivitySplitRow[]>().notNull().default([]),
    bestSplits: jsonb("best_splits").$type<ActivityBestSplitRow[]>().notNull().default([]),
    strengthSets: jsonb("strength_sets").$type<ActivityStrengthSetRow[]>().notNull().default([]),
    ...timestamps(),
  },
  (t) => [
    unique("activity_details_natural_key").on(t.userId, t.source, t.sourceActivityId),
    // Buổi tập bị xoá (khỏi nguồn hoặc khi xoá user) kéo theo chi tiết của nó.
    foreignKey({
      name: "activity_details_activity_fk",
      columns: [t.userId, t.source, t.sourceActivityId],
      foreignColumns: [activities.userId, activities.source, activities.sourceActivityId],
    }).onDelete("cascade"),
    rawPayloadReference("activity_details_raw_payload_fk", t),
    check("activity_details_source_check", oneOf(t.source, dataSources)),
    check(
      "activity_details_lists_check",
      sql`jsonb_typeof(${t.splits}) = 'array' and jsonb_typeof(${t.bestSplits}) = 'array' and jsonb_typeof(${t.strengthSets}) = 'array'`,
    ),
  ],
);

/** VO2 max (`vo2max`) và tuổi thể lực (`fitness-age`) theo ngày; ngày không có lần cập nhật thì không có dòng. */
export const fitnessMetrics = pgTable(
  "fitness_metrics",
  {
    id: id(),
    userId: userId(),
    source: source(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    /** VO2 max chung (chạy), ml/kg/phút, số chính xác của Garmin. */
    vo2max: real("vo2max"),
    vo2maxCycling: real("vo2max_cycling"),
    fitnessAge: real("fitness_age"),
    fitnessAgePrevious: real("fitness_age_previous"),
    chronologicalAge: integer("chronological_age"),
    /** Thành phần tuổi thể lực: BMI, nhịp nghỉ, số ngày và số phút vận động mạnh trung bình mỗi tuần. */
    fitnessAgeBmi: real("fitness_age_bmi"),
    fitnessAgeRhrBpm: integer("fitness_age_rhr_bpm"),
    vigorousDaysAvg: real("vigorous_days_avg"),
    vigorousMinutesAvg: real("vigorous_minutes_avg"),
    ...timestamps(),
  },
  (t) => [
    unique("fitness_metrics_natural_key").on(t.userId, t.source, t.metricDate),
    rawPayloadReference("fitness_metrics_raw_payload_fk", t),
    check("fitness_metrics_source_check", oneOf(t.source, dataSources)),
  ],
);

/**
 * Cân nặng và thành phần cơ thể, mỗi nguồn một dòng mỗi ngày. Dòng `garmin` là lần cân sau cùng của ngày
 * (`weight`, khối lượng đổi gam sang kg); dòng `manual` là lần khám người dùng tự nhập, không có bản thô.
 * Mỗi chỉ số lấy lần đo mới nhất có giá trị, trùng ngày thì `manual` thắng (`mergeLatestBody`).
 */
export const bodyMeasurements = pgTable(
  "body_measurements",
  {
    id: id(),
    userId: userId(),
    source: source(),
    measureDate: date("measure_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    measuredAt: timestamptz("measured_at"),
    weightKg: real("weight_kg"),
    bmi: real("bmi"),
    bodyFatPct: real("body_fat_pct"),
    bodyWaterPct: real("body_water_pct"),
    boneMassKg: real("bone_mass_kg"),
    muscleMassKg: real("muscle_mass_kg"),
    visceralFat: real("visceral_fat"),
    metabolicAge: integer("metabolic_age"),
    physiqueRating: integer("physique_rating"),
    ...timestamps(),
  },
  (t) => [
    unique("body_measurements_natural_key").on(t.userId, t.source, t.measureDate),
    rawPayloadReference("body_measurements_raw_payload_fk", t),
    check("body_measurements_source_check", oneOf(t.source, bodyMeasurementSources)),
    check("body_measurements_manual_raw_check", sql`${t.source} <> 'manual' or ${t.rawPayloadId} is null`),
    check("body_measurements_weight_check", sql`${t.weightKg} is null or ${t.weightKg} > 0`),
  ],
);

/** Giai đoạn chu kỳ kinh nguyệt, trùng `CyclePhase` của contracts. */
export const cyclePhases = ["menstrual", "follicular", "ovulation", "luteal"] as const;
export type CyclePhase = (typeof cyclePhases)[number];

/**
 * Giai đoạn chu kỳ theo ngày (`menstrual-summary`), suy ra từ ngày bắt đầu, độ dài chu kỳ, số ngày
 * hành kinh và cửa sổ thụ thai của Garmin. Không đủ thông tin để biết giai đoạn thì `phase` null.
 */
export const cycleDays = pgTable(
  "cycle_days",
  {
    id: id(),
    userId: userId(),
    source: source(),
    cycleDate: date("cycle_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    phase: text("phase"),
    /** Ngày thứ mấy của chu kỳ, từ 1. */
    dayInCycle: integer("day_in_cycle").notNull(),
    cycleStart: date("cycle_start", { mode: "string" }).notNull(),
    /** Garmin đánh dấu chu kỳ dự đoán (chưa xảy ra). */
    predicted: boolean("predicted"),
    ...timestamps(),
  },
  (t) => [
    unique("cycle_days_natural_key").on(t.userId, t.source, t.cycleDate),
    rawPayloadReference("cycle_days_raw_payload_fk", t),
    check("cycle_days_source_check", oneOf(t.source, dataSources)),
    check("cycle_days_phase_check", oneOf(t.phase, cyclePhases)),
    check("cycle_days_day_in_cycle_check", sql`${t.dayInCycle} >= 1`),
    check("cycle_days_start_check", sql`${t.cycleStart} <= ${t.cycleDate}`),
  ],
);

/**
 * Loại chỉ số tự tính theo ngày: `stress` Căng thẳng (Spec §16), `energy` Năng lượng (Spec §17). Trùng
 * `StressDay`, `EnergyDay` của contracts.
 */
export const derivedKinds = ["stress", "energy"] as const;
export type DerivedKind = (typeof derivedKinds)[number];

/** Số dư Năng lượng mang sang ngày sau (`EnergyCarry` của `@kinetiq/scoring`). */
export interface DerivedEnergyCarry {
  level: number;
  gapMin: number;
  daysCollected: number;
}

/**
 * Căng thẳng và Năng lượng tự tính theo ngày, mỗi (ngày, loại, phiên bản công thức) một dòng; không gắn
 * nguồn vì tính từ dữ liệu đã gộp. Đối tượng đầy đủ `StressDay` hoặc `EnergyDay` của contracts là
 * `{ ...summary, calibration, series }` (worker kiểm schema trước khi ghi). Ngày D của Năng lượng là cửa
 * sổ `sleep_start` giấc chính D tới `sleep_start` giấc chính D + 1; `carry` là số dư mang sang D + 1, chỉ
 * có ở dòng `energy`. `computed_at` là lần tính gần nhất của dòng.
 */
export const derivedDays = pgTable(
  "derived_days",
  {
    id: id(),
    userId: userId(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    algoVersion: text("algo_version").notNull(),
    /** `StressDay` hoặc `EnergyDay` bỏ `series` và `calibration`. */
    summary: jsonb("summary").$type<Record<string, unknown>>().notNull(),
    /** `[[phút từ 00:00 giờ Việt Nam của metric_date, giá trị | null], …]`. */
    series: jsonb("series").$type<DaySeriesPoint[]>().notNull(),
    calibration: jsonb("calibration").$type<Record<string, unknown>>().notNull(),
    carry: jsonb("carry").$type<DerivedEnergyCarry>(),
    computedAt: timestamptz("computed_at").notNull().defaultNow(),
  },
  (t) => [
    unique("derived_days_natural_key").on(t.userId, t.metricDate, t.kind, t.algoVersion),
    check("derived_days_kind_check", oneOf(t.kind, derivedKinds)),
    check("derived_days_summary_check", sql`jsonb_typeof(${t.summary}) = 'object'`),
    check("derived_days_series_check", sql`jsonb_typeof(${t.series}) = 'array'`),
    check("derived_days_calibration_check", sql`jsonb_typeof(${t.calibration}) = 'object'`),
    check(
      "derived_days_carry_check",
      sql`(${t.kind} = 'energy' and jsonb_typeof(${t.carry}) = 'object') or (${t.kind} = 'stress' and ${t.carry} is null)`,
    ),
  ],
);

/**
 * Kết quả xét nghiệm của người dùng, mỗi dòng một chỉ số của một lần khám. Giá trị lưu nguyên đơn vị người dùng
 * nhập (không quy đổi); `ref_low`, `ref_high`, `ref_text` là khoảng tham chiếu in trên phiếu, hệ thống không tự
 * đặt khoảng chuẩn. Không lưu ảnh phiếu; `source = 'photo'` chỉ ghi lại rằng số được đọc từ ảnh.
 */
export const labResults = pgTable(
  "lab_results",
  {
    id: id(),
    userId: userId(),
    measuredOn: date("measured_on", { mode: "string" }).notNull(),
    analyte: text("analyte").notNull(),
    /** Tên chỉ số; bắt buộc với `other`, null với các chỉ số trong danh mục (tên lấy từ danh mục). */
    name: text("name"),
    value: real("value").notNull(),
    unit: text("unit").notNull(),
    refLow: real("ref_low"),
    refHigh: real("ref_high"),
    refText: text("ref_text"),
    labName: text("lab_name"),
    source: text("source").notNull(),
    ...timestamps(),
  },
  (t) => [
    index("lab_results_user_measured_idx").on(t.userId, t.measuredOn.desc()),
    check("lab_results_analyte_check", oneOf(t.analyte, labAnalytes)),
    check("lab_results_source_check", oneOf(t.source, labResultSources)),
  ],
);

/**
 * Số lượt đọc phiếu khám bằng Claude mà một người đã dùng trong một ngày giờ Việt Nam (`day`). Chỉ là bộ đếm:
 * không lưu tệp, tên tệp hay kết quả đọc. API tăng `count` bằng một câu lệnh nguyên tử nên đúng khi nhiều
 * instance cùng chạy.
 */
export const labExtractUsage = pgTable(
  "lab_extract_usage",
  {
    userId: userId(),
    day: date("day", { mode: "string" }).notNull(),
    count: integer("count").notNull().default(0),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "lab_extract_usage_pkey", columns: [t.userId, t.day] }),
    check("lab_extract_usage_count_check", sql`${t.count} >= 0`),
  ],
);

/** Nhóm mục nhật ký; trùng `JournalCategory` của `@kinetiq/contracts`. */
export const journalCategories = ["supplement", "activity", "tracking"] as const;
export type JournalCategoryValue = (typeof journalCategories)[number];

/** Kiểu mục nhật ký; trùng `JournalItemKind` của `@kinetiq/contracts`. */
export const journalItemKinds = ["check", "dose", "quantity", "scale", "note"] as const;
export type JournalItemKindValue = (typeof journalItemKinds)[number];

/** Đơn vị liều và số lượng; trùng `JournalUnit` của `@kinetiq/contracts`. */
export const journalUnits = ["mg", "g", "mcg", "IU", "ml", "vien", "goi", "tach", "kcal"] as const;
export type JournalUnitValue = (typeof journalUnits)[number];

/** Trạng thái một ngày nhật ký đã có dòng; ngày không có dòng là `empty` ở API. */
export const journalDayStatuses = ["filled", "skipped"] as const;
export type JournalDayStatusValue = (typeof journalDayStatuses)[number];

/** Giới hạn lưu trong ràng buộc CHECK; trùng `JOURNAL_LIMITS` của `@kinetiq/contracts`. */
export const journalLimits = { nameMax: 40, noteMax: 500, amountMax: 100_000 } as const;

const journalAmount = (name: string) => numeric(name, { precision: 10, scale: 2, mode: "number" });

/** `<cột> > 0 and <cột> <= 100000`; null qua được (CHECK chỉ chặn khi có giá trị). */
function amountInRange(column: PgColumn): SQL {
  return sql`${column} > 0 and ${column} <= ${sql.raw(String(journalLimits.amountMax))}`;
}

/**
 * Danh mục nhật ký của từng người: mục có sẵn (`key` cố định như `zinc`, `sick`, tạo khi mở danh mục lần đầu)
 * và mục riêng (`key` null). Mục có sẵn chỉ tắt được; mục riêng "xoá" là lưu trữ (`archived_at`), entry cũ giữ
 * nguyên. Kiểu `check`, `scale`, `note` không có liều và đơn vị.
 */
export const journalItems = pgTable(
  "journal_items",
  {
    id: id(),
    userId: userId(),
    key: text("key"),
    name: text("name").notNull(),
    category: text("category").notNull(),
    kind: text("kind").notNull(),
    defaultAmount: journalAmount("default_amount"),
    unit: text("unit"),
    enabled: boolean("enabled").notNull().default(true),
    /** Mục riêng tư: Telegram, phân tích thói quen và chế độ xem của người nhà phải bỏ qua. */
    isPrivate: boolean("is_private").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: timestamptz("archived_at"),
    ...timestamps(),
  },
  (t) => [
    unique("journal_items_user_key").on(t.userId, t.key),
    // Đích của khoá ngoại ghép (user_id, item_id) ở `journal_entries`.
    unique("journal_items_user_id_id_key").on(t.userId, t.id),
    check("journal_items_category_check", oneOf(t.category, journalCategories)),
    check("journal_items_kind_check", oneOf(t.kind, journalItemKinds)),
    check("journal_items_unit_check", oneOf(t.unit, journalUnits)),
    check(
      "journal_items_name_check",
      sql`char_length(btrim(${t.name})) between 1 and ${sql.raw(String(journalLimits.nameMax))}`,
    ),
    check("journal_items_default_amount_check", amountInRange(t.defaultAmount)),
    check(
      "journal_items_kind_amount_check",
      sql`${t.kind} in ('dose', 'quantity') or (${t.defaultAmount} is null and ${t.unit} is null)`,
    ),
    check("journal_items_preset_archive_check", sql`${t.key} is null or ${t.archivedAt} is null`),
  ],
);

/**
 * Một ngày nhật ký (ngày lịch giờ Asia/Ho_Chi_Minh) đã ghi (`filled`) hoặc bị bỏ qua (`skipped`). Nhật ký
 * ngày D gắn với Hồi phục sáng D + 1.
 */
export const journalDays = pgTable(
  "journal_days",
  {
    userId: userId(),
    date: date("date", { mode: "string" }).notNull(),
    status: text("status").notNull(),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ name: "journal_days_pkey", columns: [t.userId, t.date] }),
    check("journal_days_status_check", oneOf(t.status, journalDayStatuses)),
  ],
);

/**
 * Mục đã ghi của một ngày: có dòng nghĩa là "có". `amount`, `unit` cho `dose` và `quantity`; `value` 1–5 cho
 * `scale`; `text` cho `note`. Khớp kiểu mục do API kiểm. Khoá ngoại ghép bảo đảm entry chỉ trỏ tới ngày và
 * mục của chính người đó; xoá ngày thì xoá theo entry, mục đang có entry thì không xoá được (chỉ lưu trữ).
 */
export const journalEntries = pgTable(
  "journal_entries",
  {
    userId: userId(),
    date: date("date", { mode: "string" }).notNull(),
    itemId: uuid("item_id").notNull(),
    amount: journalAmount("amount"),
    unit: text("unit"),
    value: smallint("value"),
    text: text("text"),
    ...timestamps(),
  },
  (t) => [
    primaryKey({ name: "journal_entries_pkey", columns: [t.userId, t.date, t.itemId] }),
    foreignKey({
      name: "journal_entries_day_fk",
      columns: [t.userId, t.date],
      foreignColumns: [journalDays.userId, journalDays.date],
    }).onDelete("cascade"),
    foreignKey({
      name: "journal_entries_item_fk",
      columns: [t.userId, t.itemId],
      foreignColumns: [journalItems.userId, journalItems.id],
    }),
    index("journal_entries_user_item_date_idx").on(t.userId, t.itemId, t.date),
    check("journal_entries_amount_check", amountInRange(t.amount)),
    check("journal_entries_unit_check", oneOf(t.unit, journalUnits)),
    check("journal_entries_value_check", sql`${t.value} between 1 and 5`),
    check(
      "journal_entries_text_check",
      sql`char_length(${t.text}) between 1 and ${sql.raw(String(journalLimits.noteMax))}`,
    ),
  ],
);

/** Thuốc ảnh hưởng nhịp tim trong hồ sơ an toàn; trùng `HR_MEDICATIONS` của `@kinetiq/contracts`. */
export const agentHrMedications = ["none", "beta_blocker", "other_rate_control", "unspecified"] as const;
export type AgentHrMedicationValue = (typeof agentHrMedications)[number];

/** Bệnh nền trong hồ sơ an toàn; trùng `HEALTH_CONDITIONS` của `@kinetiq/contracts`. */
export const agentConditions = ["cardiovascular", "hypertension", "diabetes", "asthma", "other"] as const;
export type AgentConditionValue = (typeof agentConditions)[number];

/** Vùng chấn thương trong hồ sơ an toàn; trùng `INJURY_AREAS` của `@kinetiq/contracts`. */
export const agentInjuryAreas = ["knee", "ankle", "lower_back", "shoulder", "wrist", "other"] as const;
export type AgentInjuryAreaValue = (typeof agentInjuryAreas)[number];

/** Giới hạn lưu trong ràng buộc CHECK; trùng `AGENT_PROFILE_LIMITS` của `@kinetiq/contracts`. */
export const agentProfileLimits = { injuryNoteMax: 80, injuriesMax: 10 } as const;

/** Một chấn thương lưu trong `agent_profiles.injuries`. */
export interface AgentInjuryRow {
  area: AgentInjuryAreaValue;
  note: string | null;
}

/** Nguồn chữ của lời khuyên; trùng `AdviceSource` của `@kinetiq/contracts`. */
export const adviceSources = ["rules", "llm"] as const;
export type AdviceSourceValue = (typeof adviceSources)[number];

/** Khung giờ được lưu sẵn: chỉ bản sáng; bản 16:00 và 21:00 tính khi đọc. */
export const storedAdviceWindows = ["morning", "training", "evening"] as const;
/**
 * Trạng thái dữ liệu lúc sinh bản sáng, cùng tập với `Recommendation.status`: `ready` là đã có Hồi phục đêm qua,
 * `insufficient_data` là bản lùi (thiếu số đêm qua). Bản lùi không được giữ cố định cả ngày.
 */
export const adviceDataStatuses = ["ready", "insufficient_data"] as const;
export type AdviceDataStatusValue = (typeof adviceDataStatuses)[number];
export type StoredAdviceWindowValue = (typeof storedAdviceWindows)[number];

/** Mã cảnh báo chủ động; trùng `PROACTIVE_ALERT_CODES` của `@kinetiq/contracts`. */
export const proactiveAlertCodes = ["illness", "rhr_very_high", "spo2_low"] as const;
export type ProactiveAlertCodeValue = (typeof proactiveAlertCodes)[number];

/** `<cột> is a JSON object`. */
const jsonObject = (column: PgColumn): SQL => sql`jsonb_typeof(${column}) = 'object'`;

/**
 * Hồ sơ an toàn của trợ lý, mỗi người một dòng (Spec §10.9); chưa có dòng thì API trả mặc định (không thuốc, không
 * bệnh nền, không chấn thương, không thai kỳ). `injuries` là mảng `{ area, note }`. Ràng buộc `pregnant` theo giới
 * tính nằm ở `profiles` nên do API kiểm. Không lưu tên thuốc hay chẩn đoán.
 */
export const agentProfiles = pgTable(
  "agent_profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    hrMedication: text("hr_medication").notNull().default("none"),
    conditions: text("conditions").array().notNull().default(sql`'{}'::text[]`),
    injuries: jsonb("injuries").$type<AgentInjuryRow[]>().notNull().default([]),
    pregnant: boolean("pregnant").notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    check("agent_profiles_hr_medication_check", oneOf(t.hrMedication, agentHrMedications)),
    check(
      "agent_profiles_conditions_check",
      sql`${t.conditions} <@ array[${sql.raw(agentConditions.map((v) => `'${v}'`).join(", "))}]::text[] and array_position(${t.conditions}, null) is null`,
    ),
    check(
      "agent_profiles_injuries_check",
      sql`jsonb_typeof(${t.injuries}) = 'array' and jsonb_array_length(${t.injuries}) <= ${sql.raw(String(agentProfileLimits.injuriesMax))}
        and not jsonb_path_exists(${t.injuries}, ${sql.raw(`'$[*] ? (!exists(@.area) || !(@.area == ${agentInjuryAreas.map((a) => `"${a}"`).join(" || @.area == ")}))'`)})
        and not jsonb_path_exists(${t.injuries}, ${sql.raw(`'$[*].note ? (@.type() != "string" && @.type() != "null")'`)})
        and not jsonb_path_exists(${t.injuries}, ${sql.raw(`'$[*].note ? (@ like_regex "^.{${agentProfileLimits.injuryNoteMax + 1}}" flag "s")'`)})`,
    ),
  ],
);

/**
 * Lời khuyên buổi sáng đã sinh (Spec §10.8): mỗi (người, ngày, khung) một dòng, worker ghi đè khi sinh lại. `payload`
 * là `DayAdvice` của `@kinetiq/contracts`; `facts` là ảnh chụp đầu vào (`Recommendation.facts` cùng số của kê bài) để
 * tin Telegram và thẻ dựng từ cùng số. `model` chỉ có khi `source = 'llm'`. `data_status` cho biết bản sinh lúc đã đủ
 * dữ liệu sau ngủ (`ready`, giữ cố định trong ngày) hay là bản lùi (`insufficient_data`: API dựng lại khi đọc, worker
 * được sinh lại khi dữ liệu về).
 */
export const recommendations = pgTable(
  "recommendations",
  {
    userId: userId(),
    date: date("date", { mode: "string" }).notNull(),
    window: text("window").notNull().default("morning"),
    source: text("source").notNull(),
    model: text("model"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    facts: jsonb("facts").$type<Record<string, unknown>>().notNull(),
    algoVersion: text("algo_version").notNull(),
    generatedAt: timestamptz("generated_at").notNull().defaultNow(),
    dataStatus: text("data_status").notNull().default("insufficient_data"),
    /** Vân tay đầu vào của nhận định AI; đầu vào đổi thì bản lưu hết hiệu lực. */
    inputHash: text("input_hash"),
  },
  (t) => [
    primaryKey({ name: "recommendations_pkey", columns: [t.userId, t.date, t.window] }),
    check("recommendations_data_status_check", oneOf(t.dataStatus, adviceDataStatuses)),
    check("recommendations_window_check", oneOf(t.window, storedAdviceWindows)),
    check("recommendations_source_check", oneOf(t.source, adviceSources)),
    check("recommendations_model_check", sql`(${t.source} = 'llm') = (${t.model} is not null)`),
    check("recommendations_payload_check", jsonObject(t.payload)),
    check("recommendations_facts_check", jsonObject(t.facts)),
  ],
);

/**
 * Tổng kết tuần Thứ Hai–Chủ nhật (Spec §10.10): mỗi (người, tuần) một dòng, chạy lại thì ghi đè. `payload` là
 * `WeeklySummary` của `@kinetiq/contracts`, `message_text` là chữ tin Telegram dựng sẵn.
 */
export const weeklySummaries = pgTable(
  "weekly_summaries",
  {
    userId: userId(),
    weekStart: date("week_start", { mode: "string" }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    messageText: text("message_text").notNull(),
    generatedAt: timestamptz("generated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "weekly_summaries_pkey", columns: [t.userId, t.weekStart] }),
    check("weekly_summaries_week_start_check", sql`extract(isodow from ${t.weekStart}) = 1`),
    check("weekly_summaries_payload_check", jsonObject(t.payload)),
    check("weekly_summaries_message_text_check", sql`char_length(btrim(${t.messageText})) > 0`),
  ],
);

/**
 * Cảnh báo chủ động (Spec §9, §10.10): mỗi sáng sau khi sinh lời khuyên, có mã khuyên đi khám hoặc dấu hiệu ốm thì lưu
 * một dòng cho mỗi (người, ngày, mã), không trùng. `payload` là `RecommendationAlert`, `message_text` là chữ tin
 * Telegram dựng sẵn.
 */
export const proactiveAlerts = pgTable(
  "proactive_alerts",
  {
    userId: userId(),
    date: date("date", { mode: "string" }).notNull(),
    code: text("code").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    messageText: text("message_text").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "proactive_alerts_pkey", columns: [t.userId, t.date, t.code] }),
    check("proactive_alerts_code_check", oneOf(t.code, proactiveAlertCodes)),
    check("proactive_alerts_payload_check", jsonObject(t.payload)),
    check("proactive_alerts_message_text_check", sql`char_length(btrim(${t.messageText})) > 0`),
  ],
);

/** Trùng `AI_PROVIDERS`, `AI_KEY_STATUSES`, `AI_ADDRESS_FORMS`, `AI_MESSAGE_STATUSES` của `@kinetiq/contracts`. */
export const aiProviders = ["anthropic", "openai", "google", "openrouter"] as const;
export type AiProviderValue = (typeof aiProviders)[number];
export const aiKeyStatuses = ["active", "invalid", "no_credit"] as const;
export type AiKeyStatusValue = (typeof aiKeyStatuses)[number];
export const aiAddressForms = ["ban", "anh", "chi", "em", "co", "chu", "bac"] as const;
export const aiMessageStatuses = ["streaming", "complete", "stopped", "failed"] as const;
/** `chat`: câu hỏi trong tab Trợ lý; `advice`: nhận định trên màn Hôm nay. */
export const aiUsageKinds = ["chat", "advice"] as const;
export type AiUsageKind = (typeof aiUsageKinds)[number];

/** Đồng ý gửi dữ liệu tới nhà cung cấp AI và hồ sơ xưng hô của trợ lý; chưa có dòng là chưa đồng ý. */
export const aiSettings = pgTable(
  "ai_settings",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    consentProcessing: boolean("consent_processing").notNull().default(false),
    consentHistory: boolean("consent_history").notNull().default(false),
    consentVersion: text("consent_version"),
    consentAt: timestamptz("consent_at"),
    goal: text("goal"),
    addressForm: text("address_form").notNull().default("ban"),
    ...timestamps(),
  },
  (t) => [
    check("ai_settings_consent_check", sql`${t.consentProcessing} or not ${t.consentHistory}`),
    check("ai_settings_consent_version_check", sql`not ${t.consentProcessing} or (${t.consentVersion} is not null and ${t.consentAt} is not null)`),
    check("ai_settings_goal_check", sql`char_length(${t.goal}) between 1 and 200`),
    check("ai_settings_address_form_check", oneOf(t.addressForm, aiAddressForms)),
  ],
);

/** Khoá AI riêng của người dùng, mã hoá AES-256-GCM (AAD `user_id:ai:provider`). Mỗi người một khoá đang dùng. */
export const aiKeys = pgTable(
  "ai_keys",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    encryptedKey: bytea("encrypted_key").notNull(),
    keyIv: bytea("key_iv").notNull(),
    keyLast4: text("key_last4").notNull(),
    status: text("status").notNull().default("active"),
    lastCheckedAt: timestamptz("last_checked_at").notNull().defaultNow(),
    ...timestamps(),
  },
  (t) => [
    check("ai_keys_provider_check", oneOf(t.provider, aiProviders)),
    check("ai_keys_status_check", oneOf(t.status, aiKeyStatuses)),
    check("ai_keys_iv_check", sql`octet_length(${t.keyIv}) = 12`),
    check("ai_keys_encrypted_key_check", sql`octet_length(${t.encryptedKey}) > 16`),
    check("ai_keys_last4_check", sql`char_length(${t.keyLast4}) = 4`),
  ],
);

/** Một cuộc trò chuyện với trợ lý. */
export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    title: text("title").notNull(),
    ...timestamps(),
  },
  (t) => [
    unique("ai_conversations_id_user_id_key").on(t.id, t.userId),
    index("ai_conversations_user_updated_idx").on(t.userId, t.updatedAt),
  ],
);

/**
 * Tin nhắn; khoá ngoại ghép `(conversation_id, user_id)` nên tin không thể nằm trong hội thoại của người khác.
 * `client_message_id` chỉ có ở câu hỏi và chống gửi trùng. `evidence` là thẻ số liệu dựng từ kết quả công cụ.
 */
export const aiMessages = pgTable(
  "ai_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    conversationId: uuid("conversation_id").notNull(),
    role: text("role").notNull(),
    status: text("status").notNull(),
    content: text("content").notNull().default(""),
    evidence: jsonb("evidence").$type<Record<string, unknown>[]>().notNull().default([]),
    errorCode: text("error_code"),
    emergency: boolean("emergency").notNull().default(false),
    clientMessageId: uuid("client_message_id"),
    provider: text("provider"),
    model: text("model"),
    ...timestamps(),
  },
  (t) => [
    foreignKey({
      name: "ai_messages_conversation_fk",
      columns: [t.conversationId, t.userId],
      foreignColumns: [aiConversations.id, aiConversations.userId],
    }).onDelete("cascade"),
    unique("ai_messages_user_client_message_key").on(t.userId, t.clientMessageId),
    index("ai_messages_conversation_created_idx").on(t.conversationId, t.createdAt),
    check("ai_messages_role_check", sql`${t.role} in ('user', 'assistant')`),
    check("ai_messages_status_check", oneOf(t.status, aiMessageStatuses)),
    check("ai_messages_evidence_check", sql`jsonb_typeof(${t.evidence}) = 'array'`),
  ],
);

/** Điều trợ lý ghi nhớ lâu dài; người dùng xem và xoá được từng dòng. */
export const aiMemories = pgTable(
  "ai_memories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    content: text("content").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("ai_memories_user_created_idx").on(t.userId, t.createdAt),
    check("ai_memories_content_check", sql`char_length(btrim(${t.content})) between 1 and 200`),
  ],
);

/** Bộ đếm lượt và token AI theo người theo ngày giờ Việt Nam; không có nội dung. */
export const aiUsage = pgTable(
  "ai_usage",
  {
    userId: userId(),
    day: date("day", { mode: "string" }).notNull(),
    kind: text("kind").notNull(),
    count: integer("count").notNull().default(0),
    inputTokens: integer("input_tokens").notNull().default(0),
    outputTokens: integer("output_tokens").notNull().default(0),
    updatedAt: timestamptz("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "ai_usage_pkey", columns: [t.userId, t.day, t.kind] }),
    check("ai_usage_kind_check", oneOf(t.kind, aiUsageKinds)),
    check("ai_usage_counts_check", sql`${t.count} >= 0 and ${t.inputTokens} >= 0 and ${t.outputTokens} >= 0`),
  ],
);

/** Ba mươi ba bảng dữ liệu cá nhân; RLS áp cho đúng danh sách này. */
export const healthSchema = {
  sourceConnections,
  syncRuns,
  historyBackfills,
  rawPayloads,
  dailyMetrics,
  sleeps,
  hrSamples,
  activities,
  scores,
  notificationPrefs,
  profiles,
  sourceHrProfiles,
  daySeries,
  activityDetails,
  fitnessMetrics,
  bodyMeasurements,
  cycleDays,
  derivedDays,
  labResults,
  labExtractUsage,
  journalItems,
  journalDays,
  journalEntries,
  agentProfiles,
  recommendations,
  weeklySummaries,
  proactiveAlerts,
  aiSettings,
  aiKeys,
  aiConversations,
  aiMessages,
  aiMemories,
  aiUsage,
};
