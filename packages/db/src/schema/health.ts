// Mười bốn bảng dữ liệu cá nhân: mỗi dòng thuộc đúng một người qua `user_id` (RLS bật ở migration sau).
// Cột chỉ số lấy theo docs/garmin-connect-data-catalog.md và mục 3 của
// docs/health-metrics-formula-spec.md, chỉ giữ trường cần cho ba điểm số và màn hình Hôm nay;
// cột mới thêm bằng migration khi chuẩn hoá thêm trường. Đơn vị giữ như nguồn trả (giây, ms, nhịp/phút).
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

/** `backfill`: một khúc của lần nạp lịch sử lần đầu (`history_backfills`). */
export const syncTriggers = ["schedule", "manual", "morning", "backfill"] as const;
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

export const scoreKinds = ["recovery", "sleep", "strain", "stress", "training_status", "readiness"] as const;
export type ScoreKind = (typeof scoreKinds)[number];

/** `provisional`: nền có 7–13 ngày ("Tạm tính"); `full`: từ 14 ngày. Dưới 7 ngày thì không có điểm. */
export const scoreConfidences = ["provisional", "full"] as const;
export type ScoreConfidence = (typeof scoreConfidences)[number];

/** Giới tính trong hồ sơ; trùng `Sex` của `@kinetiq/contracts`. */
export const profileSexes = ["male", "female", "unspecified"] as const;
export type ProfileSex = (typeof profileSexes)[number];

/** Nền nhu cầu ngủ người dùng tự chỉnh, phút (Spec §5.1); trùng `SLEEP_NEED_BASE_RANGE` của contracts. */
export const sleepNeedBaseRange = { min: 390, max: 570 } as const;

/** Cân nặng người dùng nhập, kg; trùng `WEIGHT_KG_RANGE` của contracts. */
export const weightKgRange = { min: 30, max: 250 } as const;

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
    /** Stress cao nhất trong ngày, 0–100. */
    stressMaxLevel: integer("stress_max_level"),
    /**
     * Thời gian theo mức stress của Garmin (giây): nghỉ, thấp, vừa, cao, vận động, chưa phân loại.
     * Số đối chiếu thật duy nhất của chuỗi stress trong ngày (Garmin không trả chuỗi theo giờ).
     */
    stressRestSeconds: integer("stress_rest_seconds"),
    stressLowSeconds: integer("stress_low_seconds"),
    stressMediumSeconds: integer("stress_medium_seconds"),
    stressHighSeconds: integer("stress_high_seconds"),
    stressActivitySeconds: integer("stress_activity_seconds"),
    stressUncategorizedSeconds: integer("stress_uncategorized_seconds"),
    /** Nhãn mức stress ngày của Garmin (`balanced`, `stressful`, …), giữ nguyên chuỗi nguồn trả. */
    stressQualifier: text("stress_qualifier"),
    /**
     * HRV Status của Garmin cho đêm ngủ kết thúc ở ngày này (`hrv-daily: hrvSummary.status`, viết hoa:
     * `BALANCED`, `UNBALANCED`, `LOW`, `POOR`), giữ nguyên chuỗi nguồn trả. Đầu vào của Trạng thái tập luyện.
     */
    hrvStatus: text("hrv_status"),
    /** Calo tiêu hao cả ngày (kcal): tổng, vận động, nghỉ; `daily-summaries: calories.burned*`. */
    caloriesTotal: integer("calories_total"),
    caloriesActive: integer("calories_active"),
    caloriesResting: integer("calories_resting"),
    /** Mục tiêu phút cường độ của tuần theo Garmin; phút mạnh tính gấp đôi (`intensityMinutes.goal`). */
    intensityMinutesGoal: integer("intensity_minutes_goal"),
    ...timestamps(),
  },
  (t) => [
    unique("daily_metrics_natural_key").on(t.userId, t.source, t.metricDate),
    rawPayloadReference("daily_metrics_raw_payload_fk", t),
    check("daily_metrics_source_check", oneOf(t.source, dataSources)),
    check("daily_metrics_nap_seconds_check", sql`${t.napSeconds} is null or ${t.napSeconds} >= 0`),
    check(
      "daily_metrics_stress_max_level_check",
      sql`${t.stressMaxLevel} is null or ${t.stressMaxLevel} between 0 and 100`,
    ),
    check(
      "daily_metrics_calories_check",
      sql`(${t.caloriesTotal} is null or ${t.caloriesTotal} >= 0) and (${t.caloriesActive} is null or ${t.caloriesActive} >= 0) and (${t.caloriesResting} is null or ${t.caloriesResting} >= 0)`,
    ),
    check(
      "daily_metrics_intensity_minutes_goal_check",
      sql`${t.intensityMinutesGoal} is null or ${t.intensityMinutesGoal} > 0`,
    ),
    check(
      "daily_metrics_stress_seconds_check",
      sql`(${t.stressRestSeconds} is null or ${t.stressRestSeconds} >= 0) and (${t.stressLowSeconds} is null or ${t.stressLowSeconds} >= 0) and (${t.stressMediumSeconds} is null or ${t.stressMediumSeconds} >= 0) and (${t.stressHighSeconds} is null or ${t.stressHighSeconds} >= 0) and (${t.stressActivitySeconds} is null or ${t.stressActivitySeconds} >= 0) and (${t.stressUncategorizedSeconds} is null or ${t.stressUncategorizedSeconds} >= 0)`,
    ),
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
    /** Training Load của buổi do Garmin tính (`activityTrainingLoad`, điểm); chỉ đọc, không cộng vào Strain ngày. */
    trainingLoad: real("training_load"),
    ...timestamps(),
  },
  (t) => [
    unique("activities_natural_key").on(t.userId, t.source, t.sourceActivityId),
    index("activities_user_start_idx").on(t.userId, t.startAt),
    rawPayloadReference("activities_raw_payload_fk", t),
    check("activities_source_check", oneOf(t.source, dataSources)),
    check("activities_duration_check", sql`${t.durationSeconds} >= 0`),
    check("activities_training_load_check", sql`${t.trainingLoad} is null or ${t.trainingLoad} >= 0`),
  ],
);

/**
 * VO2 max theo ngày Garmin cập nhật (`vo2max: [].generic`): mỗi `calendarDate` một dòng, chỉ có ở ngày
 * Garmin ước lượng lại (khoảng 4 lần trong 30 ngày), không phải mọi ngày.
 */
export const dailyVo2max = pgTable(
  "daily_vo2max",
  {
    id: id(),
    userId: userId(),
    source: source(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    /** `vo2MaxPreciseValue`, ml/kg/phút, một chữ số thập phân. */
    vo2MaxPrecise: real("vo2max_precise"),
    /** `vo2MaxValue`, ml/kg/phút, số nguyên Garmin hiển thị. */
    vo2MaxValue: integer("vo2max_value"),
    ...timestamps(),
  },
  (t) => [
    unique("daily_vo2max_natural_key").on(t.userId, t.source, t.metricDate),
    rawPayloadReference("daily_vo2max_raw_payload_fk", t),
    check("daily_vo2max_source_check", oneOf(t.source, dataSources)),
    check("daily_vo2max_precise_check", sql`${t.vo2MaxPrecise} is null or ${t.vo2MaxPrecise} > 0`),
    check("daily_vo2max_value_check", sql`${t.vo2MaxValue} is null or ${t.vo2MaxValue} > 0`),
    check("daily_vo2max_has_value_check", sql`${t.vo2MaxPrecise} is not null or ${t.vo2MaxValue} is not null`),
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
  /** Giờ nhận tin sáng (giờ Asia/Saigon); đồng bộ chạy trước 15 phút. */
  morningTime: time("morning_time").notNull().default("06:30"),
  telegramEnabled: boolean("telegram_enabled").notNull().default(false),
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
    /** Cân nặng (kg), null khi chưa nhập; là đầu vào tải sức mạnh của Strain. */
    weightKg: real("weight_kg"),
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
      "profiles_weight_kg_check",
      sql`${t.weightKg} between ${sql.raw(String(weightKgRange.min))} and ${sql.raw(String(weightKgRange.max))}`,
    ),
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
 * Tuổi thể lực theo ngày kéo (`fitness-age`: `fitnessAge`, `chronologicalAge`, `previousFitnessAge`): endpoint
 * trả số mới nhất tính tới ngày hỏi, nên mỗi ngày đồng bộ giữ một dòng và `source_updated_date` là ngày Garmin
 * tính số đó (`lastUpdated`).
 */
export const dailyFitnessAge = pgTable(
  "daily_fitness_age",
  {
    id: id(),
    userId: userId(),
    source: source(),
    metricDate: date("metric_date", { mode: "string" }).notNull(),
    rawPayloadId: rawPayloadId(),
    /** `fitnessAge`, tuổi, một chữ số thập phân. */
    fitnessAge: real("fitness_age").notNull(),
    /** `chronologicalAge`, tuổi thật theo hồ sơ Garmin. */
    chronologicalAge: integer("chronological_age").notNull(),
    /** `previousFitnessAge`, tuổi thể lực của lần tính trước; null khi Garmin không trả. */
    previousFitnessAge: real("previous_fitness_age"),
    /** Ngày Garmin tính số này (`lastUpdated`); null khi nguồn không ghi. */
    sourceUpdatedDate: date("source_updated_date", { mode: "string" }),
    ...timestamps(),
  },
  (t) => [
    unique("daily_fitness_age_natural_key").on(t.userId, t.source, t.metricDate),
    rawPayloadReference("daily_fitness_age_raw_payload_fk", t),
    check("daily_fitness_age_source_check", oneOf(t.source, dataSources)),
    check("daily_fitness_age_fitness_age_check", sql`${t.fitnessAge} > 0 and ${t.fitnessAge} <= 120`),
    check("daily_fitness_age_chronological_age_check", sql`${t.chronologicalAge} between 1 and 120`),
    check(
      "daily_fitness_age_previous_check",
      sql`${t.previousFitnessAge} is null or (${t.previousFitnessAge} > 0 and ${t.previousFitnessAge} <= 120)`,
    ),
  ],
);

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

/** Mười bốn bảng dữ liệu cá nhân; RLS áp cho đúng danh sách này. */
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
  dailyVo2max,
  dailyFitnessAge,
};
