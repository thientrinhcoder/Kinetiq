import { DEFAULT_TIMEZONE } from "../common.js";
import { TodayResponseSchema } from "../today.js";
import { energyCalibrationForDay } from "../derived.js";

/** Người dùng đã đủ 14 ngày nền, ngủ khá, hồi phục vùng xanh, có hai hoạt động và khuyến nghị đầy đủ. */
export const todayReadyFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: 72, zone: "green", flags: [] },
    sleep: { value: 84, flags: [] },
    strain: { value: 12.4, flags: [] },
  },
  energy: { value: 68, max: 91, min: 24, band: "ok", source: "garmin", asOf: "2026-12-01T14:02:00+07:00", final: false },
  sleepScore: { value: 84, band: "good", source: "garmin" },
  metrics: [
    { key: "hrv_night", value: 58, unit: "ms", deltaFromBaseline: 4, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "resting_hr", value: 54, unit: "bpm", deltaFromBaseline: -2, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "sleep_duration", value: 432, unit: "min", deltaFromBaseline: 18, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "steps", value: 8432, unit: "steps", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "stress", value: 28, unit: "level", deltaFromBaseline: null, secondaryValue: null, qualifier: "low", asOfDate: null },
    { key: "calories", value: 2410, unit: "kcal", deltaFromBaseline: null, secondaryValue: 640, qualifier: null, asOfDate: null },
    { key: "heart_rate", value: 48, unit: "bpm", deltaFromBaseline: null, secondaryValue: 156, qualifier: null, asOfDate: null },
    { key: "vo2max", value: 52.4, unit: "ml_kg_min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: "2026-11-28" },
    { key: "fitness_age", value: 34, unit: "years", deltaFromBaseline: null, secondaryValue: 39, qualifier: null, asOfDate: "2026-11-29" },
  ],
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  recommendation: {
    status: "ready",
    driver: "recovery_green",
    headline: "Hồi phục tốt: hôm nay tập cường độ vừa đến cao",
    items: [
      { kind: "training", text: "Sức bền hoặc sức mạnh, 45–60 phút" },
      { kind: "training", text: "Còn thiếu 46 phút cường độ để đạt 150 phút tuần này: thêm 1 buổi vùng 2 × 50 phút" },
      { kind: "sleep", text: "Đi ngủ lúc 22:30 để đủ 7g30p" },
      { kind: "recovery", text: "Giãn cơ 10 phút sau buổi tập" },
      { kind: "nutrition", text: "Uống khoảng 2.450 ml nước" },
    ],
    targetStrain: { min: 11.1, max: 14.1 },
    facts: {
      recoveryZone: "green",
      recoveryScore: 72,
      alerts: [],
      acwr: 1.05,
      loadBand: "optimal",
      highStrainStreakDays: 0,
      sleepDebtMin: 25,
      sleepConsistency: 86,
      bedtime: "22:30",
      intensityWeek: {
        weekStart: "2026-11-30",
        goalMin: 150,
        doneMin: 104,
        remainingMin: 46,
        zones: { z1: 38, z2: 71, z3: 22, z4: 9, z5: 2 },
      },
      waterMl: 2450,
      topSport28d: "running",
      skipped: [
        { rule: "stress_energy", reason: "Chưa có điểm Căng thẳng và Năng lượng" },
        { rule: "journal_habits", reason: "Chưa có nhật ký" },
      ],
      zoneGuidance: {
        goal: "improve",
        targetPct: { easy: 80, tempo: 5, hard: 15 },
        actualPct: { easy: 77, tempo: 15, hard: 8 },
        focusZone: 4,
        reason: "hard_deficit",
      },
    },
  },
  activities: [
    {
      activityId: "act-20261201-0612",
      type: "running",
      name: "Chạy bộ buổi sáng",
      startAt: "2026-12-01T06:12:00+07:00",
      durationMin: 42,
      strain: 8.9,
    },
    {
      activityId: "act-20261201-1745",
      type: "strength_training",
      name: null,
      startAt: "2026-12-01T17:45:00+07:00",
      durationMin: 35,
      strain: 6.1,
    },
  ],
  updatedAt: "2026-12-01T14:02:00+07:00",
});

/** Người mới kết nối: "Đang học cơ thể bạn (5/14 ngày)", chưa có điểm Hồi phục nên chưa đủ dữ liệu để gợi ý. */
export const todayLearningFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: null, zone: null, flags: [] },
    sleep: { value: 68, flags: [] },
    strain: { value: 8.7, flags: [] },
  },
  energy: { value: null, max: null, min: null, band: null, source: "garmin", asOf: null, final: false },
  sleepScore: { value: null, band: null, source: "garmin" },
  metrics: [
    { key: "hrv_night", value: 41, unit: "ms", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "resting_hr", value: 63, unit: "bpm", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "sleep_duration", value: 365, unit: "min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "steps", value: 5210, unit: "steps", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "stress", value: 41, unit: "level", deltaFromBaseline: null, secondaryValue: null, qualifier: "low", asOfDate: null },
    { key: "calories", value: 2180, unit: "kcal", deltaFromBaseline: null, secondaryValue: 410, qualifier: null, asOfDate: null },
    { key: "heart_rate", value: 51, unit: "bpm", deltaFromBaseline: null, secondaryValue: 132, qualifier: null, asOfDate: null },
    { key: "vo2max", value: null, unit: "ml_kg_min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "fitness_age", value: null, unit: "years", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
  ],
  calibration: { stage: "learning", daysCollected: 5, daysRequired: 14 },
  recommendation: {
    status: "insufficient_data",
    driver: "none",
    headline: "Chưa đủ dữ liệu để gợi ý",
    items: [{ kind: "sleep", text: "Đeo đồng hồ khi ngủ để Kinetiq học cơ thể bạn (5/14 ngày)" }],
    targetStrain: null,
    facts: {
      recoveryZone: null,
      recoveryScore: null,
      alerts: [],
      acwr: null,
      loadBand: null,
      highStrainStreakDays: 0,
      sleepDebtMin: null,
      sleepConsistency: null,
      bedtime: null,
      intensityWeek: null,
      waterMl: null,
      topSport28d: null,
      skipped: [{ rule: "recovery_zone", reason: "Chưa có điểm Hồi phục (5/14 ngày)" }],
    },
  },
  activities: [
    {
      activityId: "act-20261201-0705",
      type: "walking",
      name: null,
      startAt: "2026-12-01T07:05:00+07:00",
      durationMin: 28,
      strain: null,
    },
  ],
  updatedAt: "2026-12-01T07:15:00+07:00",
});

/** Nền 9/14 ngày: điểm có nhãn "Tạm tính", dải vàng, khuyến nghị đầy đủ. */
export const todayProvisionalFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: 58, zone: "yellow", flags: [] },
    sleep: { value: 76, flags: [] },
    strain: { value: 9.3, flags: [] },
  },
  energy: { value: 38, max: 74, min: 31, band: "low", source: "garmin", asOf: "2026-12-01T13:40:00+07:00", final: false },
  sleepScore: { value: 63, band: "fair", source: "garmin" },
  metrics: [
    { key: "hrv_night", value: 47, unit: "ms", deltaFromBaseline: -3, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "resting_hr", value: 58, unit: "bpm", deltaFromBaseline: 1, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "sleep_duration", value: 402, unit: "min", deltaFromBaseline: -12, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "steps", value: 6718, unit: "steps", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "stress", value: 41, unit: "level", deltaFromBaseline: null, secondaryValue: null, qualifier: "low", asOfDate: null },
    { key: "calories", value: 2180, unit: "kcal", deltaFromBaseline: null, secondaryValue: 410, qualifier: null, asOfDate: null },
    { key: "heart_rate", value: 51, unit: "bpm", deltaFromBaseline: null, secondaryValue: 132, qualifier: null, asOfDate: null },
    { key: "vo2max", value: 51.9, unit: "ml_kg_min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "fitness_age", value: 35, unit: "years", deltaFromBaseline: null, secondaryValue: 39, qualifier: null, asOfDate: null },
  ],
  calibration: { stage: "provisional", daysCollected: 9, daysRequired: 14 },
  recommendation: {
    status: "ready",
    driver: "recovery_yellow",
    headline: "Hồi phục vừa: tập nhẹ vùng 2",
    items: [
      { kind: "training", text: "Vùng 2, 30–45 phút" },
      { kind: "sleep", text: "Đi ngủ lúc 22:15 để trả dần nợ ngủ 1g05p" },
    ],
    targetStrain: { min: 10.5, max: 13.0 },
    facts: {
      recoveryZone: "yellow",
      recoveryScore: 58,
      alerts: [],
      acwr: 0.92,
      loadBand: "optimal",
      highStrainStreakDays: 0,
      sleepDebtMin: 65,
      sleepConsistency: 78,
      bedtime: "22:15",
      intensityWeek: null,
      waterMl: null,
      topSport28d: "cycling",
      skipped: [{ rule: "water", reason: "Chưa có cân nặng" }],
    },
  },
  activities: [
    {
      activityId: "act-20261201-0630",
      type: "cycling",
      name: "Đạp xe quanh hồ",
      startAt: "2026-12-01T06:30:00+07:00",
      durationMin: 55,
      strain: 9.3,
    },
  ],
  updatedAt: "2026-12-01T13:40:00+07:00",
});

/** Cảnh báo `hrv_low_streak`: HRV đêm 58 → 52 → 49 ms trong ba ngày, dải vàng, khuyến nghị giảm tải. */
export const todayAlertFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: 49, zone: "yellow", flags: [] },
    sleep: { value: 71, flags: [] },
    strain: { value: 6.8, flags: [] },
  },
  energy: { value: 19, max: 52, min: 19, band: "drained", source: "garmin", asOf: "2026-12-01T08:20:00+07:00", final: false },
  sleepScore: { value: 48, band: "poor", source: "garmin" },
  metrics: [
    { key: "hrv_night", value: 49, unit: "ms", deltaFromBaseline: -9, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "resting_hr", value: 56, unit: "bpm", deltaFromBaseline: 3, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "sleep_duration", value: 389, unit: "min", deltaFromBaseline: -25, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "steps", value: 7104, unit: "steps", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "stress", value: 41, unit: "level", deltaFromBaseline: null, secondaryValue: null, qualifier: "low", asOfDate: null },
    { key: "calories", value: 2180, unit: "kcal", deltaFromBaseline: null, secondaryValue: 410, qualifier: null, asOfDate: null },
    { key: "heart_rate", value: 51, unit: "bpm", deltaFromBaseline: null, secondaryValue: 132, qualifier: null, asOfDate: null },
    { key: "vo2max", value: 51.9, unit: "ml_kg_min", deltaFromBaseline: null, secondaryValue: null, qualifier: null, asOfDate: null },
    { key: "fitness_age", value: 35, unit: "years", deltaFromBaseline: null, secondaryValue: 39, qualifier: null, asOfDate: null },
  ],
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  recommendation: {
    status: "ready",
    driver: "hrv_low_streak",
    headline: "HRV thấp 3 ngày liên tiếp: nên nghỉ nhẹ hôm nay",
    items: [
      { kind: "training", text: "Đi bộ hoặc giãn cơ nhẹ" },
      { kind: "sleep", text: "Đi ngủ lúc 22:00 để đủ 8g00p" },
      { kind: "recovery", text: "HRV đêm 58 → 52 → 49 ms: thư giãn, hạn chế rượu bia" },
      { kind: "nutrition", text: "Uống khoảng 2.450 ml nước" },
    ],
    targetStrain: { min: null, max: 8.0 },
    facts: {
      recoveryZone: "yellow",
      recoveryScore: 49,
      alerts: [{ code: "hrv_low_streak", series: [58, 52, 49], unit: "ms", baseline: 61 }],
      acwr: 1.18,
      loadBand: "optimal",
      highStrainStreakDays: 0,
      sleepDebtMin: 95,
      sleepConsistency: 72,
      bedtime: "22:00",
      intensityWeek: null,
      waterMl: 2450,
      topSport28d: "running",
      skipped: [],
    },
  },
  activities: [],
  updatedAt: "2026-12-01T08:20:00+07:00",
});

/**
 * Như `todayReadyFixture`, kèm thẻ Năng lượng Kinetiq (`kinetiqEnergy`) và Căng thẳng hôm qua 34 (Thấp). Năng lượng theo test vector
 * Spec §17.3 tới 16:12: ngủ từ 23:00 đêm qua nạp 63,9 (dậy 94), thức 10 giờ tiêu 36,0 còn 58 (Ổn); cùng cửa
 * sổ và cùng số với `energyDayTestVectorFixture` tại thời điểm đó.
 */
export const todayEnergyFixture = TodayResponseSchema.parse({
  ...todayReadyFixture,
  updatedAt: "2026-12-01T16:12:00+07:00",
  kinetiqEnergy: {
    atWake: 93.9,
    current: 57.9,
    band: "ok",
    charged: 63.9,
    drained: 36,
    calibration: energyCalibrationForDay(22),
    vendorBodyBattery: 61,
    updatedAt: "2026-12-01T16:12:00+07:00",
  },
  stressYesterday: { avg: 34.2, band: "low", lowWear: false },
});

/**
 * Người mới, ngày đầu có dữ liệu: Năng lượng `Đang hiệu chỉnh` (đã trọn 0/3 ngày), khởi tạo E = 50 lúc
 * mẫu đầu tiên 07:15 nên chưa nạp, chưa tiêu; chưa có Căng thẳng hôm qua.
 */
export const todayEnergyCalibratingFixture = TodayResponseSchema.parse({
  ...todayLearningFixture,
  kinetiqEnergy: {
    atWake: null,
    current: 50,
    band: "low",
    charged: 0,
    drained: 0,
    calibration: energyCalibrationForDay(1),
    vendorBodyBattery: null,
    updatedAt: "2026-12-01T07:15:00+07:00",
  },
  stressYesterday: null,
});
