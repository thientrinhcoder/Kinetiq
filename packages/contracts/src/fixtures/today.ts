import { DEFAULT_TIMEZONE } from "../common.js";
import { TodayResponseSchema } from "../today.js";

/** Người dùng đã đủ 14 ngày nền, ngủ khá, hồi phục vùng xanh. */
export const todayReadyFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: 72, zone: "green" },
    sleep: { value: 84 },
    strain: { value: 12.4 },
  },
  metrics: [
    { key: "hrv_night", value: 58, unit: "ms", deltaFromBaseline: 4 },
    { key: "resting_hr", value: 54, unit: "bpm", deltaFromBaseline: -2 },
    { key: "sleep_duration", value: 432, unit: "min", deltaFromBaseline: 18 },
    { key: "steps", value: 8432, unit: "steps", deltaFromBaseline: null },
  ],
  calibration: { status: "ready", daysCollected: 14, daysRequired: 14 },
  updatedAt: "2026-12-01T14:02:00+07:00",
});

/** Người mới kết nối: "Đang học cơ thể bạn (5/14 ngày)", chưa có điểm Hồi phục. */
export const todayLearningFixture = TodayResponseSchema.parse({
  date: "2026-12-01",
  timezone: DEFAULT_TIMEZONE,
  algoVersion: "1.0.0",
  scores: {
    recovery: { value: null, zone: null },
    sleep: { value: 68 },
    strain: { value: 8.7 },
  },
  metrics: [
    { key: "hrv_night", value: 41, unit: "ms", deltaFromBaseline: null },
    { key: "resting_hr", value: 63, unit: "bpm", deltaFromBaseline: null },
    { key: "sleep_duration", value: 365, unit: "min", deltaFromBaseline: null },
    { key: "steps", value: 5210, unit: "steps", deltaFromBaseline: null },
  ],
  calibration: { status: "learning", daysCollected: 5, daysRequired: 14 },
  updatedAt: "2026-12-01T07:15:00+07:00",
});
