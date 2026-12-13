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

export const scoreKinds = ["recovery", "sleep", "strain"] as const;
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

/** Chiều cao người dùng nhập, cm; trùng `HEIGHT_CM_RANGE` của contracts. */
export const heightCmRange = { min: 100, max: 230 } as const;

/** Tình trạng hút thuốc trong hồ sơ; trùng `SmokingStatus` của `@kinetiq/contracts`. */
export const smokingStatuses = ["never", "former", "current", "unspecified"] as const;
export type SmokingStatusValue = (typeof smokingStatuses)[number];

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
    /** Chiều cao (cm), null khi chưa nhập; chưa vào công thức điểm nào. */
    heightCm: real("height_cm"),
    smokingStatus: text("smoking_status").notNull().default("unspecified"),
    /** Năm bỏ thuốc; chỉ có khi `smoking_status = 'former'`. Lưu năm để khỏi phải sửa theo thời gian. */
    smokingQuitYear: integer("smoking_quit_year"),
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
  labResults,
  labExtractUsage,
};
