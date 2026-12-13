import type { IntradaySeries } from "../metric-catalog.js";
import { EnergyDaySchema, StressDaySchema, energyCalibrationForDay, stressBandOf, type DerivedGap } from "../derived.js";

// Căng thẳng và Năng lượng tự tính của ngày 01/12/2026, cùng người dùng mẫu của Spec §13 (HRmax 184,
// nền nhịp nghỉ 54). Thức dậy 06:10, đi ngủ 22:30; chạy bộ 06:12–06:54, tập sức mạnh 17:45–18:20.
// Phút tính từ 00:00 giờ Việt Nam ngày 01/12/2026.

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
const SAMPLE_SEC = 120; // bước 2 phút

/** Giấc ngủ chính đêm trước: 23:00 ngày 30/11 tới lúc thức dậy 06:10. */
const SLEEP_GAP: DerivedGap = { kind: "sleep", startMin: -60, endMin: WAKE_MIN };

const ACTIVITY_GAPS: DerivedGap[] = [
  SLEEP_GAP,
  { kind: "activity", startMin: 372, endMin: 444 }, // chạy 06:12–06:54 và 30 phút sau
  { kind: "unmeasured", startMin: 780, endMin: 840 }, // tháo đồng hồ 13:00–14:00
  { kind: "activity", startMin: 1065, endMin: 1130 }, // sức mạnh 17:45–18:20 và 30 phút sau
];

const gapAt = (gaps: DerivedGap[], minute: number) => gaps.find((g) => minute >= g.startMin && minute < g.endMin);

/**
 * Căng thẳng ban ngày dao động quanh 34, thêm một cơn căng thẳng 14:30–16:30 lên tới 84 (dải Cao);
 * làm tròn một chữ số thập phân.
 */
function stressAt(minute: number): number {
  const wave = 34 + 18 * Math.sin(((minute - WAKE_MIN) / 240) * Math.PI);
  const peak = Math.max(0, 1 - Math.abs(minute - 930) / 60) * 50;
  return Math.round(Math.min(100, Math.max(0, wave + peak)) * 10) / 10;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Ngày Căng thẳng có tổng hợp sinh từ chính chuỗi: thời lượng theo dải đếm mẫu × 120 giây, `avg` là
 * trung bình mẫu được tính, `max` là trung bình trượt 30 phút (15 mẫu liền) lớn nhất, độ phủ là phần mẫu
 * thức có nhịp tim (mọi mẫu trừ `unmeasured`).
 */
function stressDayFromSeries(gaps: DerivedGap[], sleepAvg: number) {
  const series = intradaySeries(WAKE_MIN, BED_MIN, 2, (m) => (gapAt(gaps, m) ? null : stressAt(m)));
  const durations = { rest: 0, low: 0, medium: 0, high: 0, activity: 0, unmeasured: 0 };
  for (const [minute, value] of series) {
    const gap = gapAt(gaps, minute);
    if (gap) durations[gap.kind === "activity" ? "activity" : "unmeasured"] += SAMPLE_SEC;
    else if (value !== null) durations[stressBandOf(value)] += SAMPLE_SEC;
  }
  const scored = series.flatMap(([, v]) => (v === null ? [] : [v]));
  const avg = round1(scored.reduce((a, b) => a + b, 0) / scored.length);
  let max = 0;
  for (let i = 0; i + 15 <= series.length; i += 1) {
    const window = series.slice(i, i + 15).map(([, v]) => v);
    if (window.every((v) => v !== null)) max = Math.max(max, (window as number[]).reduce((a, b) => a + b, 0) / 15);
  }
  const coveragePct = round1((1 - durations.unmeasured / (series.length * SAMPLE_SEC)) * 100);
  return {
    date: "2026-12-01",
    algoVersion: "1.1.0",
    avg,
    max: round1(max),
    sleepAvg,
    band: stressBandOf(avg),
    durations,
    coveragePct,
    lowWear: coveragePct < 60,
    calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
    series,
    gaps,
    updatedAt: "2026-12-01T22:35:00+07:00",
  } as const;
}

/** Ngày đeo đủ (tháo đồng hồ một giờ trưa), có cơn căng thẳng dải Cao chiều, khoảng ngủ đêm trước và hai khoảng vận động. */
export const stressDayFullFixture = StressDaySchema.parse(stressDayFromSeries(ACTIVITY_GAPS, 12.3));

const LOW_WEAR_GAPS: DerivedGap[] = [
  SLEEP_GAP,
  { kind: "activity", startMin: 372, endMin: 444 },
  { kind: "unmeasured", startMin: 600, endMin: 1110 }, // tháo đồng hồ 10:00–18:30
];

/** Phủ 48% giờ thức: vẫn tính, gắn nhãn `Thiếu dữ liệu đeo`. */
export const stressDayLowWearFixture = StressDaySchema.parse(stressDayFromSeries(LOW_WEAR_GAPS, 11.8));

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
  durations: { rest: 0, low: 0, medium: 0, high: 0, activity: 0, unmeasured: (BED_MIN - WAKE_MIN) * 60 },
  coveragePct: 0,
  lowWear: true,
  calibration: { stage: "full", daysCollected: 14, daysRequired: 14 },
  series: [],
  gaps: [{ kind: "unmeasured", startMin: WAKE_MIN, endMin: BED_MIN }],
  updatedAt: "2026-12-01T22:35:00+07:00",
});

/** E(t) nội suy tuyến tính giữa các mốc `[phút, E]`, làm tròn một chữ số thập phân. */
function linearKnots(knots: ReadonlyArray<readonly [number, number]>) {
  return (minute: number): number => {
    for (let i = 1; i < knots.length; i += 1) {
      const [m0, e0] = knots[i - 1]!;
      const [m1, e1] = knots[i]!;
      if (minute <= m1) return round1(e0 + ((e1 - e0) * (minute - m0)) / (m1 - m0));
    }
    return knots[knots.length - 1]![1];
  };
}

/**
 * Test vector Spec §17.3 trên cửa sổ Năng lượng của ngày 01/12/2026: từ `sleep_start` đêm trước (23:00,
 * phút −60) tới `sleep_start` đêm nay (23:00, phút 1380). E lúc đi ngủ đêm trước 30,0; ngủ 7,2 giờ lên 93,9
 * (dậy 06:12); thức 10 giờ S = 40 xuống 57,9; chạy 1 giờ x = 0,60 xuống 43,9; thức 5 giờ S = 30 xuống 27,9;
 * nghỉ 0,8 giờ lên 29,1. Nạp 63,9 + 1,2 = 65,1; tiêu 36 + 14 + 16 = 66,0.
 */
const testVectorEnergyAt = linearKnots([
  [-60, 30.0],
  [372, 93.9],
  [972, 57.9],
  [1032, 43.9],
  [1332, 27.9],
  [1380, 29.1],
]);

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
  calibration: energyCalibrationForDay(22),
  series: intradaySeries(-60, 1390, 10, testVectorEnergyAt),
  gaps: [],
  updatedAt: "2026-12-01T23:05:00+07:00",
});

/**
 * Ngày thứ hai sau khi kết nối (`Đang hiệu chỉnh`, đã trọn 1/3 ngày), số liệu tới 14:02. Đi ngủ 23:10 đêm
 * trước ở 42,0, dậy 06:10 ở 71,4 (nạp 29,4); thức tới 11:30 xuống 48,2; tháo đồng hồ 11:30–12:30 tiêu
 * 2,0 còn 46,2; nghỉ tới 14:02 nạp 2,3 lên 48,5. Nạp 31,7; tiêu 25,2.
 */
const calibratingEnergyAt = linearKnots([
  [-50, 42.0],
  [370, 71.4],
  [690, 48.2],
  [750, 46.2],
  [842, 48.5],
]);

export const energyDayCalibratingFixture = EnergyDaySchema.parse({
  date: "2026-12-01",
  algoVersion: "1.1.0",
  atWake: 71.4,
  atBed: null,
  min: 46.2,
  current: 48.5,
  charged: 31.7,
  drained: 25.2,
  band: "low",
  calibration: energyCalibrationForDay(2),
  series: intradaySeries(-50, 850, 10, calibratingEnergyAt),
  gaps: [{ kind: "unmeasured", startMin: 690, endMin: 750 }],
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
  calibration: energyCalibrationForDay(1),
  series: [],
  gaps: [],
  updatedAt: "2026-12-01T14:02:00+07:00",
});
