import type { IntradaySeries } from "../metric-catalog.js";
import { EnergyDaySchema, StressDaySchema, stressBandOf, type DerivedGap } from "../derived.js";

// Căng thẳng và Năng lượng tự tính của ngày 01/12/2026, cùng người dùng mẫu của Spec §13 (HRmax 184,
// nền nhịp nghỉ 54). Thức dậy 06:10, đi ngủ 22:30; chạy bộ 06:12–06:54, tập sức mạnh 17:45–18:20.

/** Chuỗi đều bước `step` phút từ `from` tới `to` (không gồm `to`), giá trị theo `valueAt`. */
export function intradaySeries(
  from: number,
  to: number,
  step: number,
  valueAt: (minute: number) => number | null,
): IntradaySeries {
  const points: IntradaySeries = [];
  for (let minute = from; minute < to; minute += step) points.push([minute, valueAt(minute)]);
  return points;
}

const WAKE_MIN = 370; // 06:10
const BED_MIN = 1350; // 22:30

const ACTIVITY_GAPS: DerivedGap[] = [
  { kind: "activity", startMin: 372, endMin: 444 }, // chạy 06:12–06:54 và 30 phút sau
  { kind: "activity", startMin: 1065, endMin: 1130 }, // sức mạnh 17:45–18:20 và 30 phút sau
];

const inGaps = (gaps: DerivedGap[], minute: number) => gaps.some((g) => minute >= g.startMin && minute < g.endMin);

/** Căng thẳng ban ngày dao động quanh 34, đỉnh đầu giờ chiều; làm tròn một chữ số thập phân. */
function stressAt(minute: number): number {
  const wave = 18 * Math.sin(((minute - WAKE_MIN) / 240) * Math.PI);
  return Math.round(Math.min(100, Math.max(0, 34 + wave)) * 10) / 10;
}

function stressSeries(gaps: DerivedGap[]): IntradaySeries {
  return intradaySeries(WAKE_MIN, BED_MIN, 2, (m) => (inGaps(gaps, m) ? null : stressAt(m)));
}

/** Ngày đeo đủ: phủ 88% giờ thức, trung bình 34 (dải Thấp), hai khoảng vận động. */
export const stressDayFullFixture = StressDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  avg: 34.2,
  max: 71.4,
  sleepAvg: 12.3,
  band: stressBandOf(34.2),
  durations: { rest: 20_280, low: 15_600, medium: 6_480, high: 1_200, activity: 8_160, unmeasured: 7_080 },
  coveragePct: 88,
  lowWear: false,
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  series: stressSeries(ACTIVITY_GAPS),
  gaps: ACTIVITY_GAPS,
  updatedAt: "2026-12-01T22:35:00+07:00",
});

const LOW_WEAR_GAPS: DerivedGap[] = [
  { kind: "activity", startMin: 372, endMin: 444 },
  { kind: "unmeasured", startMin: 600, endMin: 1110 }, // tháo đồng hồ 10:00–18:30
];

/** Phủ 48% giờ thức: vẫn tính, gắn nhãn `Thiếu dữ liệu đeo`. */
export const stressDayLowWearFixture = StressDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  avg: 27.6,
  max: 58.0,
  sleepAvg: 11.8,
  band: stressBandOf(27.6),
  durations: { rest: 13_680, low: 8_400, medium: 1_800, high: 0, activity: 4_320, unmeasured: 30_600 },
  coveragePct: 48,
  lowWear: true,
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  series: stressSeries(LOW_WEAR_GAPS),
  gaps: LOW_WEAR_GAPS,
  updatedAt: "2026-12-01T22:35:00+07:00",
});

/** Người mới 4/14 ngày: vẫn tính bằng nhịp nghỉ hồ sơ, hiển thị `Tạm tính`. */
export const stressDayLearningFixture = StressDaySchema.parse({
  ...stressDayFullFixture,
  calibration: { stage: "learning", daysCollected: 4, daysRequired: 14 },
});

/** Không có mẫu nhịp tim nào lúc thức (quên đeo cả ngày). */
export const stressDayNoDataFixture = StressDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  avg: null,
  max: null,
  sleepAvg: null,
  band: null,
  durations: { rest: 0, low: 0, medium: 0, high: 0, activity: 0, unmeasured: 58_800 },
  coveragePct: 0,
  lowWear: true,
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  series: [],
  gaps: [{ kind: "unmeasured", startMin: WAKE_MIN, endMin: BED_MIN }],
  updatedAt: "2026-12-01T22:35:00+07:00",
});

/**
 * Test vector Spec §17.3: E lúc đi ngủ đêm trước 30,0; ngủ 7,2 giờ lên 93,9; thức 10 giờ S = 40 xuống
 * 57,9; chạy 1 giờ x = 0,60 xuống 43,9; thức 5 giờ S = 30 xuống 27,9; nghỉ 0,8 giờ lên 29,1.
 * Chuỗi lấy mẫu 10 phút theo từng đoạn tuyến tính, phút tính từ 00:00 ngày 01/12/2026.
 */
function testVectorEnergyAt(minute: number): number {
  // Mốc (phút, E): ngủ 23:00 hôm trước → dậy 06:12, rồi các đoạn thức, chạy, thức, nghỉ.
  const knots: ReadonlyArray<readonly [number, number]> = [
    [-60, 30.0],
    [372, 93.9],
    [972, 57.9],
    [1032, 43.9],
    [1332, 27.9],
    [1380, 29.1],
  ];
  for (let i = 1; i < knots.length; i += 1) {
    const [m0, e0] = knots[i - 1]!;
    const [m1, e1] = knots[i]!;
    if (minute <= m1) return Math.round((e0 + ((e1 - e0) * (minute - m0)) / (m1 - m0)) * 10) / 10;
  }
  return knots[knots.length - 1]![1];
}

export const energyDayTestVectorFixture = EnergyDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  atWake: 93.9,
  atBed: 29.1,
  min: 27.9,
  current: 29.1,
  charged: 65.1,
  drained: 66.0,
  band: "low",
  calibration: { stage: "ready", daysCollected: 21, daysRequired: 3 },
  series: intradaySeries(-60, 1390, 10, testVectorEnergyAt),
  gaps: [],
  updatedAt: "2026-12-01T23:05:00+07:00",
});

/** Ngày thứ hai sau khi kết nối: `Đang hiệu chỉnh` (2/3 ngày), số liệu mới tới 14:02. */
export const energyDayCalibratingFixture = EnergyDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  atWake: 71.4,
  atBed: null,
  min: 48.2,
  current: 52.6,
  charged: 38.5,
  drained: 25.1,
  band: "good",
  calibration: { stage: "calibrating", daysCollected: 2, daysRequired: 3 },
  series: intradaySeries(370, 850, 10, (m) => Math.round((71.4 - ((71.4 - 52.6) * (m - 370)) / 480) * 10) / 10),
  gaps: [{ kind: "unmeasured", startMin: 720, endMin: 780 }],
  updatedAt: "2026-12-01T14:02:00+07:00",
});

/** Chưa có dữ liệu nhịp tim nào từ khi kết nối: không có số, chưa bắt đầu hiệu chỉnh. */
export const energyDayNoDataFixture = EnergyDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  atWake: null,
  atBed: null,
  min: null,
  current: null,
  charged: null,
  drained: null,
  band: null,
  calibration: { stage: "calibrating", daysCollected: 0, daysRequired: 3 },
  series: [],
  gaps: [],
  updatedAt: "2026-12-01T14:02:00+07:00",
});
