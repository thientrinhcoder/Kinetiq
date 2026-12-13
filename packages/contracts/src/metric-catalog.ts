import { z } from "zod";

// Danh mục chỉ số: nguồn duy nhất về tên tiếng Việt, đơn vị, nguồn và mức hỗ trợ cho giao diện, API và
// trợ lý. Khoá theo khoá chuẩn của docs/garmin-connect-data-catalog.md mục 3–9; chỉ số Kinetiq tự tính
// theo docs/health-metrics-formula-spec.md; trường gói Personal không có (mục 11) ghi `unsupported`.
// Không có mã toạ độ hay vị trí: hệ thống không lưu và không trả toạ độ.

/** Sáu màn của tab Chỉ số, cũng là tham số `:screen` của `GET /api/metrics/:screen`. */
export const METRIC_SCREENS = ["sleep", "strain", "recovery", "stress", "fitness", "body"] as const;
export const MetricScreenSchema = z.enum(METRIC_SCREENS).meta({ id: "MetricScreen" });
export type MetricScreen = z.infer<typeof MetricScreenSchema>;

/** Nơi một chỉ số hiển thị: sáu màn Chỉ số cộng màn chi tiết hoạt động (`activity`). */
export const MetricCatalogScreenSchema = z.enum([...METRIC_SCREENS, "activity"]).meta({ id: "MetricCatalogScreen" });
export type MetricCatalogScreen = z.infer<typeof MetricCatalogScreenSchema>;

/** `G` đồng bộ từ Garmin, `T` Kinetiq tự tính, `N` người dùng nhập. */
export const MetricSourceSchema = z.enum(["G", "T", "N"]).meta({ id: "MetricSource" });
export type MetricSource = z.infer<typeof MetricSourceSchema>;

/** `unsupported`: gói Garmin Personal không trả trường này, giao diện hiện `Thiết bị không hỗ trợ`. */
export const MetricSupportSchema = z.enum(["supported", "unsupported"]).meta({ id: "MetricSupport" });
export type MetricSupport = z.infer<typeof MetricSupportSchema>;

/**
 * Cách hiển thị `value` (đơn vị của `value` là trường `unit` của mục danh mục):
 * - `duration`: thời lượng theo `unit` của mục (`phút`, riêng thời lượng Căng thẳng `stress.duration.*` và
 *   `stress.self_duration.*` là `giây` cho khớp `StressDurations`) → `7g12p`;
 * - `clock`: mốc giờ, phút tính từ 00:00 giờ Việt Nam **của ngày đang xem D** → `22:45`. Âm là tối D−1
 *   (23:30 hôm trước là −30), lớn hơn 1440 là sang D+1. Mỗi mã `clock` ghi rõ nó thuộc đêm nào: đêm trước
 *   ngày D (giấc ngủ chính của D, kết thúc sáng D) hay đêm của ngày D (tối D, đi ngủ cho giấc chính D+1);
 * - `integer`, `decimal1`, `decimal2`: số kiểu Việt Nam `8.432`, `12,4`, `1,05`;
 * - `percent`: điểm phần trăm 0–100 → `72%`; `steps` → `8.432 bước`; `bpm` → `54 nhịp/phút`;
 *   `brpm` → `14,2 nhịp thở/phút`; `ms` → `58 ms`; `kcal` → `2.140 kcal`;
 * - `distance`: mét → `5,2 km`; `pace`: m/s → `5:32/km`;
 * - `label`: nhãn chữ ở `MetricValue.text`;
 * - `series`: chuỗi trong ngày, trả ở `series` của màn, không ở `metrics`;
 * - `list`: danh sách có cấu trúc, trả ở trường riêng của màn (ví dụ `naps`, `laps`).
 */
export const METRIC_FORMATS = [
  "duration",
  "clock",
  "integer",
  "decimal1",
  "decimal2",
  "percent",
  "steps",
  "bpm",
  "brpm",
  "ms",
  "kcal",
  "distance",
  "pace",
  "label",
  "series",
  "list",
] as const;
export const MetricFormatSchema = z.enum(METRIC_FORMATS).meta({ id: "MetricFormat" });
export type MetricFormat = z.infer<typeof MetricFormatSchema>;

/** Định dạng không phải một giá trị đơn: không nằm trong `metrics` của phản hồi màn và không có xu hướng. */
export const NON_SCALAR_FORMATS: ReadonlySet<MetricFormat> = new Set(["series", "list"]);

export const MetricDefinitionSchema = z
  .object({
    nameVi: z.string().min(1),
    /** Đơn vị của `value` trong API, viết tiếng Việt (`nhịp/phút`, `phút`, `m`); `null` khi không có đơn vị. */
    unit: z.string().min(1).nullable(),
    source: MetricSourceSchema,
    screen: MetricCatalogScreenSchema,
    support: MetricSupportSchema,
    format: MetricFormatSchema,
    /** Có biểu đồ xu hướng 7/30/90 ngày (`GET /api/metrics/trend`). */
    trend: z.boolean(),
    /**
     * Giá trị là một khoảng: `MetricValue` `ok` mang số ở `range` (`value` có thể `null`). Mã khác bắt
     * buộc có `value` khi `ok`, `range` chỉ là thông tin phụ.
     */
    range: z.boolean(),
  })
  .refine((d) => !d.trend || (d.support === "supported" && d.format !== "label" && !NON_SCALAR_FORMATS.has(d.format)), {
    message: "chỉ chỉ số số học được hỗ trợ mới có xu hướng",
    path: ["trend"],
  })
  .refine((d) => !d.range || (d.format !== "label" && !NON_SCALAR_FORMATS.has(d.format)), {
    message: "chỉ chỉ số số học mới là dạng khoảng",
    path: ["range"],
  })
  .meta({ id: "MetricDefinition" });
export type MetricDefinition = z.infer<typeof MetricDefinitionSchema>;

type Screen = MetricCatalogScreen;

function def(
  source: MetricSource,
  screen: Screen,
  nameVi: string,
  unit: string | null,
  format: MetricFormat,
  trend: boolean,
): MetricDefinition {
  return { nameVi, unit, source, screen, support: "supported", format, trend, range: false };
}
/** Đánh dấu mục danh mục có giá trị là một khoảng (`MetricValue.range`). */
const asRange = (d: MetricDefinition): MetricDefinition => ({ ...d, range: true });
/** Trường Garmin có trong gói Personal. */
const g = (screen: Screen, nameVi: string, unit: string | null, format: MetricFormat, trend = false) =>
  def("G", screen, nameVi, unit, format, trend);
/** Chỉ số Kinetiq tự tính. */
const t = (screen: Screen, nameVi: string, unit: string | null, format: MetricFormat, trend = false) =>
  def("T", screen, nameVi, unit, format, trend);
/** Trường gói Garmin Personal không có (danh mục dữ liệu mục 11): luôn `unsupported`, không có xu hướng. */
const unsupported = (screen: Screen, nameVi: string, unit: string | null, format: MetricFormat): MetricDefinition => ({
  ...def("G", screen, nameVi, unit, format, false),
  support: "unsupported",
});

const MIN = "phút";
const SEC = "giây";
const BPM = "nhịp/phút";
const BRPM = "nhịp thở/phút";
const PCT = "%";

const DEFINITIONS = {
  // Giấc ngủ: tự tính (Spec §5)
  /** Không ghi `%`, khớp vòng điểm Giấc ngủ (`score-ring.tsx` chỉ ghi `%` cho Hồi phục). */
  "sleep.score": t("sleep", "Giấc ngủ", null, "integer", true),
  "sleep.need": t("sleep", "Nhu cầu ngủ", MIN, "duration", true),
  "sleep.debt": t("sleep", "Nợ ngủ", MIN, "duration", true),
  "sleep.efficiency": t("sleep", "Hiệu quả giấc ngủ", PCT, "percent", true),
  "sleep.consistency": t("sleep", "Độ đều giờ ngủ", PCT, "percent", true),
  "sleep.restorative_pct": t("sleep", "Ngủ phục hồi (sâu và REM)", PCT, "percent", true),
  /** Đêm của ngày D: giờ nên đi ngủ tối D (Spec §5.4), ví dụ 1350 là 22:30. */
  "sleep.bedtime_recommended": t("sleep", "Giờ nên đi ngủ", null, "clock"),
  // Giấc ngủ: Garmin (danh mục 3.1–3.4)
  /** Đêm trước ngày D: giờ đi ngủ của giấc chính ngày D, ví dụ −30 là 23:30 tối D−1. */
  "sleep.start": g("sleep", "Giờ đi ngủ", null, "clock", true),
  /** Đêm trước ngày D: giờ thức dậy sáng D, ví dụ 370 là 06:10. */
  "sleep.end": g("sleep", "Giờ thức dậy", null, "clock", true),
  "sleep.asleep": g("sleep", "Tổng thời gian ngủ", MIN, "duration", true),
  "sleep.stage.deep": g("sleep", "Ngủ sâu", MIN, "duration", true),
  "sleep.stage.light": g("sleep", "Ngủ nông", MIN, "duration", true),
  "sleep.stage.rem": g("sleep", "REM", MIN, "duration", true),
  "sleep.stage.awake": g("sleep", "Thức trong đêm", MIN, "duration", true),
  "sleep.unmeasurable": g("sleep", "Không đo được", MIN, "duration"),
  "sleep.awake_count": g("sleep", "Số lần thức", "lần", "integer", true),
  "sleep.hr_avg": g("sleep", "Nhịp tim khi ngủ", BPM, "bpm", true),
  "sleep.resp_avg": g("sleep", "Nhịp thở khi ngủ", BRPM, "brpm", true),
  "sleep.resp_min": g("sleep", "Nhịp thở thấp nhất khi ngủ", BRPM, "brpm"),
  "sleep.resp_max": g("sleep", "Nhịp thở cao nhất khi ngủ", BRPM, "brpm"),
  "sleep.spo2_avg": g("sleep", "SpO2 khi ngủ", PCT, "percent", true),
  "sleep.spo2_min": g("sleep", "SpO2 thấp nhất khi ngủ", PCT, "percent"),
  "sleep.spo2_max": g("sleep", "SpO2 cao nhất khi ngủ", PCT, "percent"),
  "sleep.spo2_hr_avg": g("sleep", "Nhịp tim lúc đo SpO2", BPM, "bpm"),
  "sleep.stress_avg": g("sleep", "Stress khi ngủ (Garmin)", null, "integer", true),
  "sleep.breathing_disruption": g("sleep", "Mức gián đoạn hô hấp", null, "label"),
  "sleep.vendor_score": g("sleep", "Sleep Score (Garmin)", null, "integer", true),
  "sleep.stage_pct.deep": g("sleep", "Tỷ lệ ngủ sâu", PCT, "percent"),
  "sleep.stage_pct.light": g("sleep", "Tỷ lệ ngủ nông", PCT, "percent"),
  "sleep.stage_pct.rem": g("sleep", "Tỷ lệ REM", PCT, "percent"),
  "sleep_need.vendor_baseline": g("sleep", "Nhu cầu ngủ nền (Garmin)", MIN, "duration"),
  "sleep_need.vendor_actual": g("sleep", "Nhu cầu ngủ đêm qua (Garmin)", MIN, "duration", true),
  "sleep_need.vendor_next": g("sleep", "Nhu cầu ngủ đêm nay (Garmin)", MIN, "duration"),
  /**
   * Đêm của ngày D: khung giờ nên đi ngủ tối D ở `MetricValue.range`, lấy nguyên
   * `sleepNeed.recommendedBedtimeStartMins`…`EndMins` (Garmin trả khoảng 1370…1410).
   */
  "sleep.vendor_bedtime_window": asRange(g("sleep", "Khung giờ nên đi ngủ (Garmin)", null, "clock")),
  /**
   * Đêm trước ngày D: khung ngủ tối ưu của giấc vừa ngủ ở `MetricValue.range`, lấy nguyên
   * `sleepAlignment.optimalSleepWindowStartMins`…`EndMins` (Garmin trả âm, ví dụ −10…430 là 23:50–07:10).
   */
  "circadian.optimal_window": asRange(g("sleep", "Khung ngủ tối ưu theo nhịp sinh học", null, "clock")),
  /** Đêm trước ngày D: điểm giữa giấc ngủ chính ngày D, ví dụ 170 là 02:50. */
  "circadian.last_midpoint": g("sleep", "Điểm giữa giấc ngủ", null, "clock", true),
  "circadian.alignment_status": g("sleep", "Độ khớp nhịp sinh học", null, "label"),
  "nap.total": g("sleep", "Ngủ trưa", MIN, "duration", true),
  "nap.sessions": g("sleep", "Các giấc ngủ trưa", null, "list"),
  "sleep.hypnogram": unsupported("sleep", "Giai đoạn ngủ theo phút", null, "series"),

  // Hồi phục
  "recovery.score": t("recovery", "Hồi phục", PCT, "integer", true),
  "hrv.night_avg": g("recovery", "HRV đêm qua", "ms", "ms", true),
  "hrv.night_5min_high": g("recovery", "HRV cao nhất trong 5 phút", "ms", "ms"),
  "hrv.night_series": g("recovery", "HRV trong đêm", "ms", "series"),
  "hrv.vendor_weekly_avg": g("recovery", "HRV trung bình 7 ngày (Garmin)", "ms", "ms"),
  /** Khoảng nền cân bằng `balancedLow`–`balancedUpper` ở `MetricValue.range`. */
  "hrv.vendor_baseline": asRange(g("recovery", "Khoảng nền HRV (Garmin)", "ms", "ms")),
  "hrv.vendor_status": g("recovery", "HRV Status (Garmin)", null, "label"),
  "hr.resting": g("recovery", "Nhịp tim nghỉ", BPM, "bpm", true),
  "hr.resting_7d": g("recovery", "Nhịp tim nghỉ trung bình 7 ngày", BPM, "bpm"),
  "hr.abnormal_events": g("recovery", "Nhịp tim cao bất thường", BPM, "list"),
  "spo2.day_avg": g("recovery", "SpO2 trung bình ngày", PCT, "percent", true),
  "spo2.day_min": g("recovery", "SpO2 thấp nhất ngày", PCT, "percent"),
  "spo2.latest": g("recovery", "SpO2 gần nhất", PCT, "percent"),
  "spo2.sleep_avg": g("recovery", "SpO2 trung bình khi ngủ", PCT, "percent"),
  "spo2.avg_7d": g("recovery", "SpO2 trung bình 7 ngày", PCT, "percent"),
  "spo2.hourly": g("recovery", "SpO2 theo giờ", PCT, "series"),
  "resp.day_avg": g("recovery", "Nhịp thở ban ngày", BRPM, "brpm", true),
  "resp.day_min": g("recovery", "Nhịp thở thấp nhất ban ngày", BRPM, "brpm"),
  "resp.day_max": g("recovery", "Nhịp thở cao nhất ban ngày", BRPM, "brpm"),
  "recovery.skin_temp": unsupported("recovery", "Nhiệt độ da khi ngủ", "°C", "decimal1"),
  "fitness.training_readiness": unsupported("recovery", "Training Readiness", null, "integer"),
  "recovery.vendor_recovery_time": unsupported("recovery", "Thời gian hồi phục (Garmin)", MIN, "duration"),

  // Strain và tải (Spec §6, §7)
  "strain.day": t("strain", "Strain", null, "decimal1", true),
  /** Khoảng Strain mục tiêu ở `MetricValue.range`. */
  "strain.target": asRange(t("strain", "Strain mục tiêu", null, "decimal1")),
  "load.acute": t("strain", "Tải 7 ngày", "TRIMP", "integer", true),
  "load.chronic": t("strain", "Tải 28 ngày", "TRIMP", "integer", true),
  "load.acwr": t("strain", "Tỷ lệ tải 7/28 ngày", null, "decimal2", true),
  "hr.min": g("strain", "Nhịp tim thấp nhất ngày", BPM, "bpm"),
  "hr.max": g("strain", "Nhịp tim cao nhất ngày", BPM, "bpm", true),
  "hr.series": g("strain", "Nhịp tim trong ngày", BPM, "series"),
  "activity_day.intensity_min.moderate": g("strain", "Phút vận động vừa", MIN, "duration", true),
  "activity_day.intensity_min.vigorous": g("strain", "Phút vận động mạnh", MIN, "duration", true),
  "activity_day.intensity_min.goal": g("strain", "Mục tiêu phút vận động trong tuần", MIN, "duration"),
  "fitness.training_status": unsupported("strain", "Training Status", null, "label"),
  "load.vendor_acute": unsupported("strain", "Acute Load (Garmin)", null, "integer"),
  "load.vendor_ratio": unsupported("strain", "Tỷ lệ tải (Garmin)", null, "decimal2"),

  // Stress và năng lượng: Garmin (danh mục mục 5, 4.4), hiển thị phụ để đối chiếu. Thời lượng Căng thẳng
  // (Garmin và tự tính) tính giây, cùng đơn vị với `StressDurations` trong cùng phản hồi màn Stress.
  "stress.avg": g("stress", "Stress trung bình (Garmin)", null, "integer", true),
  "stress.max": g("stress", "Stress cao nhất (Garmin)", null, "integer"),
  "stress.duration.rest": g("stress", "Thời gian Nghỉ (Garmin)", SEC, "duration"),
  "stress.duration.low": g("stress", "Thời gian Thấp (Garmin)", SEC, "duration"),
  "stress.duration.medium": g("stress", "Thời gian Vừa (Garmin)", SEC, "duration"),
  "stress.duration.high": g("stress", "Thời gian Cao (Garmin)", SEC, "duration"),
  "stress.duration.activity": g("stress", "Thời gian Vận động (Garmin)", SEC, "duration"),
  "stress.duration.uncategorized": g("stress", "Thời gian không phân loại (Garmin)", SEC, "duration"),
  "stress.qualifier": g("stress", "Mức stress ngày (Garmin)", null, "label"),
  "stress.vendor_series": unsupported("stress", "Stress theo giờ (Garmin)", null, "series"),
  "energy.vendor_max": g("stress", "Body Battery cao nhất (Garmin)", null, "integer", true),
  "energy.vendor_min": g("stress", "Body Battery thấp nhất (Garmin)", null, "integer"),
  "energy.vendor_latest": g("stress", "Body Battery (Garmin)", null, "integer"),
  "energy.vendor_charged": g("stress", "Body Battery nạp (Garmin)", null, "integer"),
  "energy.vendor_drained": g("stress", "Body Battery tiêu (Garmin)", null, "integer"),
  "energy.vendor_series": g("stress", "Body Battery trong ngày (Garmin)", null, "series"),
  "energy.vendor_events": g("stress", "Sự kiện Body Battery (Garmin)", null, "list"),
  // Căng thẳng tự tính (Spec §16): luôn kèm nhãn "Ước tính từ nhịp tim"
  "stress.self_avg": t("stress", "Căng thẳng", null, "integer", true),
  "stress.self_max": t("stress", "Căng thẳng cao nhất", null, "integer"),
  "stress.self_sleep_avg": t("stress", "Căng thẳng khi ngủ", null, "integer", true),
  "stress.self_duration.rest": t("stress", "Thời gian Nghỉ", SEC, "duration"),
  "stress.self_duration.low": t("stress", "Thời gian Thấp", SEC, "duration"),
  "stress.self_duration.medium": t("stress", "Thời gian Vừa", SEC, "duration"),
  "stress.self_duration.high": t("stress", "Thời gian Cao", SEC, "duration"),
  "stress.self_duration.activity": t("stress", "Thời gian Vận động", SEC, "duration"),
  "stress.self_duration.unmeasured": t("stress", "Thời gian Không đo", SEC, "duration"),
  "stress.self_coverage": t("stress", "Độ phủ dữ liệu đeo", PCT, "percent"),
  // Năng lượng tự tính (Spec §17)
  "energy.self_wake": t("stress", "Năng lượng lúc dậy", null, "integer", true),
  "energy.self_bed": t("stress", "Năng lượng lúc đi ngủ", null, "integer", true),
  "energy.self_min": t("stress", "Năng lượng thấp nhất", null, "integer"),
  "energy.self_charged": t("stress", "Năng lượng nạp", null, "integer"),
  "energy.self_drained": t("stress", "Năng lượng tiêu", null, "integer"),

  // Thể lực (danh mục mục 8)
  "fitness.vo2max": g("fitness", "VO2 max", "ml/kg/phút", "decimal1", true),
  "fitness.vendor_age": g("fitness", "Tuổi thể lực (Garmin)", "tuổi", "integer", true),
  "fitness.vendor_age.components": g("fitness", "Thành phần tuổi thể lực (Garmin)", null, "list"),
  "zones.hr_max": g("fitness", "Nhịp tim tối đa dùng cho vùng", BPM, "bpm"),
  "zones.hr_rest": g("fitness", "Nhịp tim nghỉ dùng cho vùng", BPM, "bpm"),
  "zones.lthr": g("fitness", "Nhịp tim ngưỡng lactate", BPM, "bpm"),
  "zones.floor": g("fitness", "Mốc dưới năm vùng nhịp tim", BPM, "list"),
  "zones.method": g("fitness", "Cách tính vùng nhịp tim", null, "label"),
  "fitness.endurance_score": unsupported("fitness", "Endurance Score", null, "integer"),
  "fitness.hill_score": unsupported("fitness", "Hill Score", null, "integer"),
  "fitness.race_prediction": unsupported("fitness", "Dự đoán thành tích", MIN, "duration"),
  "fitness.heat_acclimation": unsupported("fitness", "Thích nghi nhiệt", PCT, "percent"),
  "fitness.altitude_acclimation": unsupported("fitness", "Thích nghi độ cao", "m", "integer"),

  // Sinh hoạt và cơ thể (danh mục mục 6, 9)
  "activity_day.steps": g("body", "Bước chân", "bước", "steps", true),
  "activity_day.steps_goal": g("body", "Mục tiêu bước", "bước", "steps"),
  "activity_day.distance": g("body", "Quãng đường đi bộ", "m", "distance", true),
  "activity_day.floors_up": g("body", "Tầng leo", "tầng", "integer", true),
  "activity_day.floors_down": g("body", "Tầng xuống", "tầng", "integer"),
  "activity_day.kcal_active": g("body", "Calo vận động", "kcal", "kcal", true),
  "activity_day.kcal_resting": g("body", "Calo nghỉ", "kcal", "kcal"),
  "activity_day.kcal_total": g("body", "Tổng calo", "kcal", "kcal", true),
  "body.weight": g("body", "Cân nặng", "kg", "decimal1", true),
  "body.bmi": g("body", "BMI", null, "decimal1", true),
  "body.fat_pct": g("body", "Tỷ lệ mỡ", PCT, "decimal1", true),
  "body.muscle": g("body", "Khối lượng cơ", "kg", "decimal1", true),
  "body.bone": g("body", "Khối lượng xương", "kg", "decimal1"),
  "body.water_pct": g("body", "Tỷ lệ nước", PCT, "decimal1"),
  "body.visceral_fat": g("body", "Mỡ nội tạng", null, "integer"),
  "body.metabolic_age": g("body", "Tuổi trao đổi chất", "tuổi", "integer"),
  "body.weight_goal": g("body", "Cân nặng mục tiêu", "kg", "decimal1"),
  "nutrition.water_ml": g("body", "Nước đã uống", "ml", "integer", true),
  "nutrition.water_goal_ml": g("body", "Mục tiêu nước", "ml", "integer"),
  "cycle.phase": g("body", "Giai đoạn chu kỳ", null, "label"),
  "device.model": unsupported("body", "Mẫu thiết bị", null, "label"),
  "device.battery": unsupported("body", "Pin thiết bị", PCT, "percent"),

  // Chi tiết hoạt động (danh mục mục 7); không có toạ độ, địa danh hay đường chạy
  "workout.strain": t("activity", "Strain buổi tập", null, "decimal1"),
  "workout.muscular_load": t("activity", "Tải cơ bắp", "kg", "integer"),
  "workout.duration": g("activity", "Thời lượng", MIN, "duration"),
  "workout.moving": g("activity", "Thời gian di chuyển", MIN, "duration"),
  "workout.elapsed": g("activity", "Tổng thời gian", MIN, "duration"),
  "workout.distance": g("activity", "Quãng đường", "m", "distance"),
  "workout.speed_avg": g("activity", "Tốc độ trung bình", "m/s", "pace"),
  "workout.speed_max": g("activity", "Tốc độ tối đa", "m/s", "pace"),
  "workout.gap": g("activity", "Tốc độ quy đổi dốc", "m/s", "pace"),
  "workout.hr_avg": g("activity", "Nhịp tim trung bình", BPM, "bpm"),
  "workout.hr_max": g("activity", "Nhịp tim cao nhất", BPM, "bpm"),
  "workout.hr_min": g("activity", "Nhịp tim thấp nhất", BPM, "bpm"),
  "workout.hr_zone_time": g("activity", "Thời gian theo vùng nhịp tim", MIN, "list"),
  "workout.power_avg": g("activity", "Công suất trung bình", "W", "integer"),
  "workout.power_max": g("activity", "Công suất tối đa", "W", "integer"),
  "workout.power_norm": g("activity", "Công suất chuẩn hoá", "W", "integer"),
  "workout.power_zone_time": g("activity", "Thời gian theo vùng công suất", MIN, "list"),
  "workout.cadence_avg": g("activity", "Guồng chân trung bình", "bước/phút", "integer"),
  "workout.cadence_max": g("activity", "Guồng chân tối đa", "bước/phút", "integer"),
  "workout.running_dynamics.ground_contact": g("activity", "Thời gian tiếp đất", "ms", "ms"),
  "workout.running_dynamics.vertical_oscillation": g("activity", "Dao động dọc", "cm", "decimal1"),
  "workout.running_dynamics.vertical_ratio": g("activity", "Tỷ lệ dọc", PCT, "decimal1"),
  "workout.running_dynamics.stride_length": g("activity", "Sải chân", "cm", "integer"),
  "workout.elevation_gain": g("activity", "Độ cao leo", "m", "integer"),
  "workout.elevation_loss": g("activity", "Độ cao xuống", "m", "integer"),
  "workout.elevation_min": g("activity", "Độ cao thấp nhất", "m", "integer"),
  "workout.elevation_max": g("activity", "Độ cao cao nhất", "m", "integer"),
  "workout.te_aerobic": g("activity", "Hiệu quả tập hiếu khí", null, "decimal1"),
  "workout.te_anaerobic": g("activity", "Hiệu quả tập kỵ khí", null, "decimal1"),
  "workout.te_label": g("activity", "Nhận xét hiệu quả tập (Garmin)", null, "label"),
  "workout.vendor_load": g("activity", "Tải buổi tập (Garmin)", null, "integer"),
  "workout.kcal": g("activity", "Calo", "kcal", "kcal"),
  "workout.kcal_bmr": g("activity", "Calo nền trong buổi", "kcal", "kcal"),
  "workout.intensity_min.moderate": g("activity", "Phút vận động vừa", MIN, "duration"),
  "workout.intensity_min.vigorous": g("activity", "Phút vận động mạnh", MIN, "duration"),
  "workout.body_battery_delta": g("activity", "Body Battery thay đổi (Garmin)", null, "integer"),
  "workout.water_loss_est": g("activity", "Nước mất ước tính", "ml", "integer"),
  "workout.stamina_begin": g("activity", "Sức bền tiềm năng lúc bắt đầu", PCT, "percent"),
  "workout.stamina_end": g("activity", "Sức bền tiềm năng lúc kết thúc", PCT, "percent"),
  "workout.stamina_min": g("activity", "Sức bền khả dụng thấp nhất", PCT, "percent"),
  "workout.impact_load": g("activity", "Tải va chạm", null, "decimal1"),
  "workout.temp_avg": g("activity", "Nhiệt độ trung bình", "°C", "decimal1"),
  "workout.temp_min": g("activity", "Nhiệt độ thấp nhất", "°C", "decimal1"),
  "workout.temp_max": g("activity", "Nhiệt độ cao nhất", "°C", "decimal1"),
  "workout.recovery_hr": g("activity", "Nhịp tim hồi phục", BPM, "bpm"),
  /** Thang 1–10: API chia `directWorkoutRpe` thô (thang 10–100 của Garmin) cho 10. */
  "workout.rpe": g("activity", "Cảm nhận gắng sức", null, "integer"),
  /** Thang 0–100 giữ nguyên `directWorkoutFeel` của Garmin. */
  "workout.feel": g("activity", "Cảm giác sau buổi tập", null, "integer"),
  "workout.compliance": g("activity", "Mức tuân thủ giáo án", PCT, "percent"),
  "workout.splits": g("activity", "Các đoạn", null, "list"),
  "workout.best_splits": g("activity", "Thời gian tốt nhất theo cự ly", MIN, "list"),
  "workout.strength_sets": g("activity", "Bài tập sức mạnh", null, "list"),
  "workout.plan_steps": g("activity", "Các bước giáo án", null, "list"),
  "workout.route": unsupported("activity", "Đường chạy", null, "series"),
} satisfies Record<string, MetricDefinition>;

export type MetricCode = keyof typeof DEFINITIONS;

/** Mọi mã chỉ số, theo thứ tự khai báo trong danh mục. */
// `Object.keys` trả `string[]`; ép về bộ mã vì khoá đến từ chính hằng `DEFINITIONS` ở trên.
export const METRIC_CODES = Object.keys(DEFINITIONS) as [MetricCode, ...MetricCode[]];
// Lời lỗi ngắn: lời mặc định liệt kê cả danh mục, làm thân lỗi 400 của `metric=foo` rất dài.
export const MetricCodeSchema = z
  .enum(METRIC_CODES, { error: "mã chỉ số không có trong danh mục" })
  .meta({ id: "MetricCode" });

/** Danh mục chỉ số; `GET /api/metrics/catalog` trả đúng hằng này dưới dạng danh sách. */
export const METRIC_CATALOG: Readonly<Record<MetricCode, MetricDefinition>> = DEFINITIONS;

export const MetricCatalogItemSchema = MetricDefinitionSchema.safeExtend({ code: MetricCodeSchema }).meta({
  id: "MetricCatalogItem",
});
export type MetricCatalogItem = z.infer<typeof MetricCatalogItemSchema>;

/** Phản hồi `GET /api/metrics/catalog`: mỗi mã đúng một lần, theo thứ tự của danh mục. */
export const MetricCatalogResponseSchema = z
  .object({ metrics: z.array(MetricCatalogItemSchema) })
  .refine((r) => new Set(r.metrics.map((m) => m.code)).size === r.metrics.length, {
    message: "mỗi mã chỉ số chỉ xuất hiện một lần",
    path: ["metrics"],
  })
  .meta({ id: "MetricCatalogResponse" });
export type MetricCatalogResponse = z.infer<typeof MetricCatalogResponseSchema>;

export function isMetricCode(value: string): value is MetricCode {
  return Object.hasOwn(METRIC_CATALOG, value);
}

export function metricDefinition(code: MetricCode): MetricDefinition {
  return METRIC_CATALOG[code];
}

/** Mục danh mục kèm mã, theo thứ tự khai báo. */
export function metricCatalogItems(): MetricCatalogItem[] {
  return METRIC_CODES.map((code) => ({ code, ...METRIC_CATALOG[code] }));
}

/** Các mã hiển thị trên một màn, theo thứ tự danh mục; `format` lọc thêm theo cách hiển thị. */
export function metricsForScreen(screen: MetricCatalogScreen, format?: (f: MetricFormat) => boolean): MetricCode[] {
  return METRIC_CODES.filter((code) => {
    const d = METRIC_CATALOG[code];
    return d.screen === screen && (!format || format(d.format));
  });
}

/** Mã một giá trị đơn của màn: phải có mặt trong `metrics` của phản hồi màn. */
export function scalarMetricsForScreen(screen: MetricCatalogScreen): MetricCode[] {
  return metricsForScreen(screen, (f) => !NON_SCALAR_FORMATS.has(f));
}

/** Mã chuỗi trong ngày của màn: phải có mặt trong `series` của phản hồi màn. */
export function seriesMetricsForScreen(screen: MetricCatalogScreen): MetricCode[] {
  return metricsForScreen(screen, (f) => f === "series");
}

/** Mã có biểu đồ xu hướng 7/30/90 ngày. */
export function trendMetricCodes(): MetricCode[] {
  return METRIC_CODES.filter((code) => METRIC_CATALOG[code].trend);
}

/** Biên phút của chuỗi trong ngày: một ngày trước tới hết ngày sau ngày đang xem. */
export const INTRADAY_MINUTE_MIN = -1440;
export const INTRADAY_MINUTE_MAX = 2880;

/** Phút của chuỗi trong ngày và khoảng trống: số nguyên trong −1440…2880. */
export const IntradayMinuteSchema = z.number().int().min(INTRADAY_MINUTE_MIN).max(INTRADAY_MINUTE_MAX);

/**
 * Schema chuỗi trong ngày, tuỳ chọn chặn dải giá trị (ví dụ Căng thẳng 0–100, Năng lượng 5–100).
 * Phút tính từ 00:00 giờ Việt Nam của ngày đang xem D (âm là tối D−1, lớn hơn 1440 là sang D+1),
 * tăng ngặt; `null` là khoảng không có mẫu, biểu đồ để trống, không nối liền.
 */
export function intradaySeriesSchema(bounds?: { min: number; max: number }) {
  const value = bounds ? z.number().min(bounds.min).max(bounds.max) : z.number();
  return z.array(z.tuple([IntradayMinuteSchema, value.nullable()])).refine(
    (points) => points.every((p, i) => i === 0 || points[i - 1]![0] < p[0]),
    { message: "phút của chuỗi phải tăng dần, không trùng" },
  );
}

/**
 * Chuỗi trong ngày: `[[phút, giá trị|null], …]`. Dữ liệu nguồn (mili giây, giây, ISO) phải đi qua
 * `normalizeIntradaySeries` trước khi kiểm schema này.
 */
export const IntradaySeriesSchema = intradaySeriesSchema().meta({ id: "IntradaySeries" });
export type IntradaySeries = z.infer<typeof IntradaySeriesSchema>;
