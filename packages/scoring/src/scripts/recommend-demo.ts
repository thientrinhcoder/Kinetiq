// Lệnh `pnpm --filter @kinetiq/scoring recommend:demo`: chạy `recommend()` với các bộ đầu vào đặt tên, in
// kỳ vọng khai báo trong từng ca, kết quả thật và PASS/FAIL; thoát mã 1 nếu có ca FAIL.
// Thuần tính toán: không đọc DB, không gọi mạng.
import { RecommendationSchema, type Recommendation } from "@kinetiq/contracts";
import { recommend } from "../recommend/recommend.js";
import { RECOMMEND } from "../recommend/params.js";
import type { RecommendDailyReading, RecommendEnergyDay, RecommendInput, RecommendStressDay } from "../recommend/types.js";
import type { BaselineStats } from "../types.js";

type Target = { min: number | null; max: number } | null;

interface Expect {
  /** Mặc định `ready`. */
  status?: "ready" | "insufficient_data";
  driver: string;
  /** Bỏ qua thì không kiểm tra. */
  target?: Target;
  /** Chuỗi con phải có trong `items[].text`. */
  items?: string[];
  /** Chuỗi con không được có trong `items[].text`. */
  absent?: string[];
  /** Mã cảnh báo đang bật, theo thứ tự. */
  alerts?: string[];
  /** `facts.skipped` phải có các luật này. */
  skipped?: string[];
  /** `facts.skipped` không được có các luật này. */
  notSkipped?: string[];
  facts?: Partial<Record<"waterMl" | "highStrainStreakDays" | "intensityWeek" | "stress" | "energy", unknown>>;
  /** Câu mở đầu phải đúng chuỗi này. */
  headline?: string;
  /** Đầu vào không hợp lệ phải ném `RangeError`. */
  throws?: boolean;
}

interface Case {
  name: string;
  input: RecommendInput;
  expect: Expect;
}

const stats = (mu: number, sigma: number): BaselineStats => ({ n: 28, stage: "full", mu, sigma });
const DATE = "2026-12-11";
const reading = (date: string, hrvMs: number, restingHrBpm: number, respirationBrpm: number): RecommendDailyReading => ({
  date,
  hrvMs,
  restingHrBpm,
  respirationBrpm,
});

/** Người khoẻ: xanh, ACWR 1,05, đủ dữ liệu, không cảnh báo. */
/** Phút theo vùng tim của tuần trong ca gốc: vùng 2–5 cộng 204 phút. */
const BASE_ZONES = { z1: 40, z2: 180, z3: 20, z4: 4, z5: 0 };


function base(): RecommendInput {
  return {
    date: DATE,
    recovery: { value: 78, zone: "green" },
    sleepScore: 84,
    hrvZ: 0.3,
    baselines: { lnHrv: stats(Math.log(61), 0.1), restingHr: stats(52, 2), respiration: stats(15, 0.5) },
    recentReadings: [
      reading("2026-12-09", 62, 52, 15),
      reading("2026-12-10", 60, 51, 15.2),
      reading("2026-12-11", 61, 52, 15),
    ],
    illnessSigns: false,
    strainLast7Days: [8, 9, 10, 7, 8, 9, 10],
    load: { acwr: 1.05, band: "optimal" },
    target: { min: 11.9, max: 14.9, cap: null },
    sleepNeedMin: 450,
    sleepDebtMin: 25,
    sleepConsistency: 86,
    bedtime: "22:30",
    // Tăng cường, vùng 4–5 mới 4 phút: dải xanh kê buổi chất lượng vùng 4.
    intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 204, zones: BASE_ZONES },
    trainingGoal: "improve",
    weightKg: 70,
    exerciseHoursToday: 1,
    topSport28d: "running",
  };
}

const with_ = (patch: Partial<RecommendInput>): RecommendInput => ({ ...base(), ...patch });
const days = (hrv: [number, number, number], rhr: [number, number, number], resp: [number, number, number]) =>
  ["2026-12-09", "2026-12-10", "2026-12-11"].map((d, i) => reading(d, hrv[i]!, rhr[i]!, resp[i]!));

/** z HRV đúng −1,0: μ = ln 40 + 0,25 và σ = 0,25 cho (ln 40 − μ) / σ = −1 chính xác trong số thực. */
const exactMinusOneBaseline = stats(Math.log(40) + 0.25, 0.25);
const strainTail = (...tail: (number | null)[]) => [8, 9, 10, 7, 8, ...tail].slice(-7);

const yellow = { recovery: { value: 55, zone: "yellow" as const }, target: { min: 8.5, max: 11.5, cap: null } };

// ---- §10.6: Căng thẳng và Năng lượng tự tính ----
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const SCORED_SEC = 36_000;

/**
 * Một ngày Căng thẳng: TB `avg`, tỷ lệ dải Cao `highPct` (% của 10 giờ có điểm), chuỗi mỗi 30 phút từ 06:00
 * tới 22:00 bằng `avg`, các giờ trong `peaks` cao hơn (giá trị riêng).
 */
function stressDay(daysAgo: number, avg: number, opts: { highPct?: number; peaks?: Record<number, number> } = {}): RecommendStressDay {
  const high = Math.round((SCORED_SEC * (opts.highPct ?? 0)) / 100);
  const series: [number, number | null][] = [];
  for (let m = 6 * 60; m < 22 * 60; m += 30) series.push([m, opts.peaks?.[Math.floor(m / 60)] ?? avg]);
  return {
    date: shift(DATE, -daysAgo),
    avg,
    durations: { rest: SCORED_SEC - high, low: 0, medium: 0, high, activity: 1_800, unmeasured: 3_600 },
    series,
  };
}

/**
 * Nền 28 ngày phẳng (TB 30, dải Cao 0%) cho hôm qua: σ chạm sàn nên ngưỡng TB đúng 32,0 và ngưỡng dải Cao
 * đúng 1,0%. Ngày 2–7 trước có đỉnh 16:00 (60), 21:00 (90, ngoài khung) và 07:00 (95, ngoài khung).
 */
function stressHistory(yesterday: RecommendStressDay | null, opts: { skip?: number[]; count?: number } = {}): RecommendStressDay[] {
  const out: RecommendStressDay[] = [];
  for (let ago = 2; ago < 2 + (opts.count ?? 34); ago += 1) {
    if (opts.skip?.includes(ago)) continue;
    out.push(stressDay(ago, 30, ago <= 7 ? { peaks: { 7: 95, 16: 60, 21: 90 } } : {}));
  }
  return yesterday ? [yesterday, ...out] : out;
}

const energyDay = (at1400: number | null, date = DATE): RecommendEnergyDay => ({
  date,
  series: [
    [-60, 31],
    [420, 93.9],
    [830, 71.2],
    ...(at1400 === null ? [] : ([[840, at1400]] as [number, number][])),
  ],
});
const red = { recovery: { value: 25, zone: "red" as const }, target: { min: 5, max: 12, cap: 10 } };

const CASES: Case[] = [
  // ---- §10.2: sáu dòng ----
  {
    name: "10.2 dòng 1: ốm (dấu hiệu sắp ốm)",
    input: with_({ illnessSigns: true, recovery: { value: 38, zone: "yellow" }, target: { min: 7, max: 10, cap: 8 } }),
    expect: { driver: "illness", target: { min: null, max: 8 }, alerts: ["illness"], items: ["Nghỉ hoàn toàn"] },
  },
  {
    name: "10.2 dòng 1: cảnh báo HRV thấp 3 ngày",
    input: with_({ ...yellow, recentReadings: days([52, 50, 49], [52, 52, 52], [15, 15, 15]) }),
    expect: { driver: "hrv_low_streak", target: { min: null, max: 8 }, alerts: ["hrv_low_streak"], items: ["HRV đêm 52 → 50 → 49 ms", "giãn cơ 15 phút"] },
  },
  {
    name: "10.2 dòng 1: cảnh báo nhịp tim nghỉ cao 3 ngày",
    input: with_({ ...yellow, recentReadings: days([61, 61, 61], [57, 58, 60], [15, 15, 15]) }),
    expect: { driver: "rhr_high_streak", target: { min: null, max: 8 }, alerts: ["rhr_high_streak"], items: ["Nhịp tim nghỉ 57 → 58 → 60 bpm"] },
  },
  {
    name: "10.2 dòng 1: cảnh báo nhịp thở cao 2 đêm",
    input: with_({ ...yellow, recentReadings: days([61, 61, 61], [52, 52, 52], [15, 16.8, 17.2]) }),
    expect: { driver: "resp_high", target: { min: null, max: 8 }, alerts: ["resp_high"], items: ["Nhịp thở khi ngủ 16,8 → 17,2 nhịp/phút"] },
  },
  {
    name: "10.2 dòng 2: dải đỏ, target đầu vào 12 bị chặn ở 10",
    input: with_(red),
    expect: { driver: "recovery_red", target: { min: null, max: 10 }, items: ["Đi bộ 30 phút vùng 1", "giãn cơ 15 phút"] },
  },
  {
    name: "10.2 dòng 3: dải vàng, Strain theo §6.5",
    input: with_(yellow),
    expect: { driver: "recovery_yellow", target: { min: 8.5, max: 11.5 }, items: ["Vùng 2, 30–45 phút"] },
  },
  {
    name: "10.2 dòng 4: xanh, ACWR ≤ 1,3, môn chạy bộ",
    input: base(),
    expect: { driver: "recovery_green", target: { min: 11.9, max: 14.9 }, items: ["Vùng 4 môn chạy bộ"] },
  },
  {
    name: "10.2 dòng 5: xanh, ACWR 1,45 (> 1,3)",
    input: with_({ load: { acwr: 1.45, band: "high" }, target: { min: 9.9, max: 12.9, cap: null } }),
    expect: { driver: "recovery_green_high_load", target: { min: 9.9, max: 12.9 }, items: ["Vùng 2 dài thay vì cường độ cao"] },
  },
  {
    name: "10.2 dòng 6: 2 ngày liên tiếp Strain ≥ 14, dải xanh",
    input: with_({ strainLast7Days: strainTail(15, 14.5) }),
    expect: { driver: "strain_streak", target: { min: null, max: 12 }, facts: { highStrainStreakDays: 2 }, items: ["Chèn ngày nhẹ"] },
  },
  {
    name: "10.2 dòng 6: chuỗi Strain cao ở dải vàng giữ driver vàng, trần 12",
    input: with_({ ...yellow, target: { min: 10.5, max: 13.4, cap: null }, strainLast7Days: strainTail(14, 16) }),
    expect: { driver: "recovery_yellow", target: { min: 10.5, max: 12 } },
  },
  // ---- biên §10.2 ----
  {
    name: "biên ACWR đúng 1,3 là xanh thường",
    input: with_({ load: { acwr: 1.3, band: "optimal" } }),
    expect: { driver: "recovery_green" },
  },
  {
    name: "biên ACWR 1,31 là xanh tải cao",
    input: with_({ load: { acwr: 1.31, band: "high" } }),
    expect: { driver: "recovery_green_high_load" },
  },
  {
    name: "biên Strain đúng 14 hai ngày liền là chuỗi",
    input: with_({ strainLast7Days: strainTail(14, 14) }),
    expect: { driver: "strain_streak", facts: { highStrainStreakDays: 2 } },
  },
  {
    name: "biên Strain 13,9 ở ngày cuối cắt chuỗi",
    input: with_({ strainLast7Days: strainTail(15, 13.9) }),
    expect: { driver: "recovery_green", facts: { highStrainStreakDays: 0 } },
  },
  {
    name: "biên chỉ 1 ngày Strain ≥ 14 chưa là chuỗi",
    input: with_({ strainLast7Days: strainTail(10, 14) }),
    expect: { driver: "recovery_green", facts: { highStrainStreakDays: 1 } },
  },
  {
    name: "biên ngày thiếu Strain cắt chuỗi",
    input: with_({ strainLast7Days: strainTail(15, null) }),
    expect: { driver: "recovery_green", facts: { highStrainStreakDays: 0 } },
  },
  {
    name: "môn tập không có tên tiếng Việt thì nói theo môn quen",
    input: with_({ topSport28d: "strength_training" }),
    expect: { driver: "recovery_green", items: ["theo môn quen"], absent: ["strength"] },
  },
  // ---- §9 biên ----
  {
    name: "biên z HRV đúng −1,0 cả 3 ngày thì bật hrv_low_streak",
    input: with_({
      baselines: { ...base().baselines, lnHrv: exactMinusOneBaseline },
      recentReadings: days([40, 40, 40], [52, 52, 52], [15, 15, 15]),
    }),
    expect: { driver: "hrv_low_streak", alerts: ["hrv_low_streak"] },
  },
  {
    name: "biên z HRV −0,99 một ngày thì không bật",
    input: with_({
      baselines: { ...base().baselines, lnHrv: exactMinusOneBaseline },
      recentReadings: days([40, 40.1, 40], [52, 52, 52], [15, 15, 15]),
    }),
    expect: { driver: "recovery_green", alerts: [] },
  },
  {
    name: "HRV thấp chỉ 2 ngày thì không bật",
    input: with_({ recentReadings: days([61, 50, 49], [52, 52, 52], [15, 15, 15]) }),
    expect: { driver: "recovery_green", alerts: [] },
  },
  {
    name: "biên nhịp tim nghỉ đúng μ + 5 (σ nhỏ) 3 ngày thì bật",
    input: with_({ recentReadings: days([61, 61, 61], [57, 57, 57], [15, 15, 15]) }),
    expect: { driver: "rhr_high_streak", alerts: ["rhr_high_streak"] },
  },
  {
    name: "biên nhịp tim nghỉ μ + 5 − 1 thì không bật",
    input: with_({ recentReadings: days([61, 61, 61], [57, 56, 57], [15, 15, 15]) }),
    expect: { driver: "recovery_green", alerts: [] },
  },
  {
    name: "biên nhịp tim nghỉ dùng 2σ khi 2σ > 5 (σ = 3, ngưỡng 58)",
    input: with_({
      baselines: { ...base().baselines, restingHr: stats(52, 3) },
      recentReadings: days([61, 61, 61], [58, 58, 58], [15, 15, 15]),
    }),
    expect: { driver: "rhr_high_streak", alerts: ["rhr_high_streak"] },
  },
  {
    name: "biên nhịp thở đúng μ + 1,5 hai đêm thì bật",
    input: with_({ recentReadings: days([61, 61, 61], [52, 52, 52], [15, 16.5, 16.5]) }),
    expect: { driver: "resp_high", alerts: ["resp_high"] },
  },
  {
    name: "biên nhịp thở μ + 1,4 thì không bật",
    input: with_({ recentReadings: days([61, 61, 61], [52, 52, 52], [15, 16.5, 16.4]) }),
    expect: { driver: "recovery_green", alerts: [] },
  },
  // ---- §10.3 ----
  {
    name: "10.3 giờ ngủ và nhu cầu ngủ",
    input: base(),
    expect: { driver: "recovery_green", items: ["Đi ngủ lúc 22:30 để đủ 7g30p"] },
  },
  {
    name: "10.3 nợ ngủ 95 phút gợi ý lên giường sớm",
    input: with_({ sleepDebtMin: 95 }),
    expect: { driver: "recovery_green", items: ["Nợ ngủ 1g35p: lên giường sớm hơn 30 phút trong 3 đêm tới"] },
  },
  {
    name: "biên nợ ngủ đúng 60 phút không gợi ý",
    input: with_({ sleepDebtMin: 60 }),
    expect: { driver: "recovery_green", absent: ["Nợ ngủ"] },
  },
  {
    name: "biên nợ ngủ 61 phút có gợi ý",
    input: with_({ sleepDebtMin: 61 }),
    expect: { driver: "recovery_green", items: ["Nợ ngủ 1g01p"] },
  },
  {
    name: "10.3 độ đều 62 nêu số phút lệch và giữ giờ dậy",
    input: with_({ sleepConsistency: 62 }),
    expect: { driver: "recovery_green", items: ["Độ đều giấc ngủ 62/100, lệch trung bình khoảng 34 phút: giữ giờ dậy cố định"] },
  },
  {
    name: "biên độ đều đúng 70 không gợi ý",
    input: with_({ sleepConsistency: 70 }),
    expect: { driver: "recovery_green", absent: ["Độ đều"] },
  },
  {
    name: "biên độ đều 69 có gợi ý",
    input: with_({ sleepConsistency: 69 }),
    expect: { driver: "recovery_green", items: ["Độ đều giấc ngủ 69/100"] },
  },
  // ---- §10.4 ----
  {
    name: "10.4 dải đỏ do giấc ngủ gợi ý ngủ trưa",
    input: with_({ ...red, sleepScore: 40, hrvZ: 0.5 }),
    expect: { driver: "recovery_red", items: ["Ngủ trưa 20 phút trước 15:00"] },
  },
  {
    name: "10.4 dải đỏ do HRV thì không gợi ý ngủ trưa",
    input: with_({ ...red, sleepScore: 70, hrvZ: -2 }),
    expect: { driver: "recovery_red", absent: ["Ngủ trưa"] },
  },
  {
    name: "10.4 dải vàng không gợi ý ngủ trưa dù ngủ kém",
    input: with_({ ...yellow, sleepScore: 40 }),
    expect: { driver: "recovery_yellow", absent: ["Ngủ trưa"] },
  },
  // ---- §10.5 ----
  {
    name: "10.5 nước 70 kg + 1 giờ = 2.700 ml, không còn hạn cà phê và hạn ăn tối",
    input: base(),
    expect: {
      driver: "recovery_green",
      facts: { waterMl: 2700 },
      items: ["Uống khoảng 2.700 ml nước"],
      absent: ["Hạn cà phê", "Hạn ăn tối"],
    },
  },
  {
    name: "10.5 nước 68 kg + 0,5 giờ = 2.340 ml",
    input: with_({ weightKg: 68, exerciseHoursToday: 0.5 }),
    expect: { driver: "recovery_green", facts: { waterMl: 2340 }, items: ["2.340 ml nước"] },
  },
  {
    name: "10.5 không cân nặng bỏ dòng nước",
    input: with_({ weightKg: null }),
    expect: { driver: "recovery_green", skipped: ["water"], facts: { waterMl: null }, absent: ["ml nước"] },
  },
  // ---- §10.5 mục tiêu phút cường độ tuần ----
  {
    name: "10.5 cường độ: còn thiếu 96 phút, thứ Sáu còn 3 ngày, xanh: 2 buổi vùng 2 × 50 phút",
    input: base(),
    expect: {
      driver: "recovery_green",
      items: ["Còn thiếu 96 phút cường độ để đạt 300 phút tuần này: thêm 2 buổi vùng 2 × 50 phút"],
      facts: { intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 204, remainingMin: 96, zones: BASE_ZONES } },
    },
  },
  {
    name: "10.5 cường độ: dải vàng vẫn gợi ý buổi vùng 2",
    input: with_(yellow),
    expect: { driver: "recovery_yellow", items: ["thêm 2 buổi vùng 2 × 50 phút"] },
  },
  {
    name: "10.5 cường độ: dải đỏ chỉ báo phần thiếu, không bù",
    input: with_(red),
    expect: {
      driver: "recovery_red",
      items: ["Còn thiếu 96 phút cường độ để đạt 300 phút tuần này; hôm nay chưa nên bù cường độ"],
      absent: ["thêm 2 buổi"],
    },
  },
  {
    name: "10.5 cường độ: ốm chỉ báo phần thiếu, không bù",
    input: with_({ illnessSigns: true, recovery: { value: 38, zone: "yellow" }, target: { min: 7, max: 10, cap: 8 } }),
    expect: { driver: "illness", items: ["hôm nay chưa nên bù cường độ"], absent: ["thêm 2 buổi"] },
  },
  {
    name: "10.5 cường độ: chuỗi Strain cao chỉ báo phần thiếu, không bù",
    input: with_({ strainLast7Days: strainTail(15, 16) }),
    expect: { driver: "strain_streak", items: ["hôm nay chưa nên bù cường độ"], absent: ["thêm 2 buổi"] },
  },
  {
    name: "10.5 cường độ: đã đạt đúng mục tiêu thì không có dòng",
    input: with_({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 300 } }),
    expect: {
      driver: "recovery_green",
      absent: ["cường độ"],
      facts: { intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 300, remainingMin: 0 } },
    },
  },
  {
    name: "10.5 cường độ: vượt mục tiêu, remainingMin về 0",
    input: with_({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 340 } }),
    expect: { driver: "recovery_green", absent: ["cường độ"], facts: { intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 340, remainingMin: 0 } } },
  },
  {
    name: "10.5 cường độ: thiếu 1 phút, buổi bù không ngắn hơn 20 phút",
    input: with_({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 299 } }),
    expect: { driver: "recovery_green", items: ["Còn thiếu 1 phút cường độ để đạt 300 phút tuần này: thêm 1 buổi vùng 2 × 20 phút"] },
  },
  {
    name: "10.5 cường độ: thiếu đúng 180 phút vào thứ Sáu (3 ngày): 3 buổi × 60 phút",
    input: with_({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 120 } }),
    expect: { driver: "recovery_green", items: ["Còn thiếu 180 phút cường độ để đạt 300 phút tuần này: thêm 3 buổi vùng 2 × 60 phút"] },
  },
  {
    name: "10.5 cường độ: thiếu 181 phút vào thứ Sáu cần 4 buổi > 3 ngày: chỉ báo phần thiếu",
    input: with_({ intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 119 } }),
    expect: { driver: "recovery_green", items: ["Còn thiếu 181 phút cường độ để đạt 300 phút tuần này"], absent: ["thêm"] },
  },
  {
    name: "10.5 cường độ: Chủ nhật còn đúng một ngày, thiếu 60 phút: 1 buổi × 60 phút",
    input: with_({ date: "2026-12-13", intensityWeek: { weekStart: "2026-12-07", goalMin: 300, doneMin: 240 }, recentReadings: [reading("2026-12-11", 62, 52, 15), reading("2026-12-12", 60, 51, 15.2), reading("2026-12-13", 61, 52, 15)] }),
    expect: { driver: "recovery_green", items: ["thêm 1 buổi vùng 2 × 60 phút"] },
  },
  {
    name: "10.5 cường độ: không có mục tiêu hoặc thiếu số một ngày: bỏ dòng và ghi skipped",
    input: with_({ intensityWeek: null }),
    expect: { driver: "recovery_green", skipped: ["intensity_goal"], absent: ["cường độ"], facts: { intensityWeek: null } },
  },
  // ---- ưu tiên §10.1 ----
  {
    name: "ưu tiên: ốm thắng cảnh báo HRV",
    input: with_({ illnessSigns: true, ...yellow, recentReadings: days([52, 50, 49], [52, 52, 52], [15, 15, 15]) }),
    expect: { driver: "illness", alerts: ["illness", "hrv_low_streak"] },
  },
  {
    name: "ưu tiên: cảnh báo HRV thắng dải đỏ",
    input: with_({ ...red, recentReadings: days([52, 50, 49], [52, 52, 52], [15, 15, 15]) }),
    expect: { driver: "hrv_low_streak", target: { min: null, max: 8 } },
  },
  {
    name: "ưu tiên: HRV thắng nhịp tim nghỉ khi cùng bật",
    input: with_({ ...yellow, recentReadings: days([52, 50, 49], [57, 58, 60], [15, 15, 15]) }),
    expect: { driver: "hrv_low_streak", alerts: ["hrv_low_streak", "rhr_high_streak"], items: ["HRV đêm", "Nhịp tim nghỉ"] },
  },
  {
    name: "ưu tiên: dải đỏ thắng chuỗi Strain cao",
    input: with_({ ...red, strainLast7Days: strainTail(15, 16) }),
    expect: { driver: "recovery_red", target: { min: null, max: 10 } },
  },
  {
    name: "ưu tiên: chuỗi Strain cao thắng tải cao ở dải xanh",
    input: with_({ load: { acwr: 1.6, band: "too_fast" }, strainLast7Days: strainTail(15, 16) }),
    expect: { driver: "strain_streak" },
  },
  // ---- thiếu đầu vào ----
  {
    name: "thiếu giờ ngủ: bỏ dòng giờ đi ngủ",
    input: with_({ bedtime: null }),
    expect: {
      driver: "recovery_green",
      skipped: ["bedtime"],
      absent: ["Đi ngủ lúc"],
      items: ["Uống khoảng 2.700 ml nước"],
    },
  },
  {
    name: "thiếu tải: coi như không cao và ghi skipped",
    input: with_({ load: null }),
    expect: { driver: "recovery_green", skipped: ["load"] },
  },
  {
    name: "thiếu Strain mục tiêu ở dải vàng: không có targetStrain",
    input: with_({ recovery: yellow.recovery, target: null }),
    expect: { driver: "recovery_yellow", target: null, skipped: ["target_strain"] },
  },
  {
    name: "thiếu nợ ngủ và độ đều: ghi skipped",
    input: with_({ sleepDebtMin: null, sleepConsistency: null }),
    expect: { driver: "recovery_green", skipped: ["sleep_debt", "sleep_consistency"] },
  },
  {
    name: "thiếu số đo nhịp tim nghỉ: bỏ cảnh báo và ghi lý do",
    input: with_({ recentReadings: days([61, 61, 61], [52, 52, 52], [15, 15, 15]).map((r, i) => (i === 1 ? { ...r, restingHrBpm: null } : r)) }),
    expect: { driver: "recovery_green", skipped: ["rhr_high_streak"], notSkipped: ["hrv_low_streak", "resp_high"] },
  },
  {
    name: "nền HRV đang học: bỏ cảnh báo HRV và ghi lý do",
    input: with_({ baselines: { ...base().baselines, lnHrv: { n: 5, stage: "learning", mu: Math.log(61), sigma: 0.12 } } }),
    expect: { driver: "recovery_green", skipped: ["hrv_low_streak"] },
  },
  {
    name: "luôn ghi bỏ qua Căng thẳng, Năng lượng và thói quen",
    input: base(),
    expect: { driver: "recovery_green", skipped: ["stress_energy", "journal_habits"] },
  },
  {
    name: "insufficient_data: chưa có Hồi phục",
    input: with_({ recovery: null }),
    expect: { status: "insufficient_data", driver: "none", target: null, skipped: ["recovery_zone"], items: ["Đeo đồng hồ khi ngủ"] },
  },
  // ---- §10.6 Căng thẳng: thở chậm ----
  {
    name: "10.6 thở chậm: Căng thẳng TB hôm qua 45 ≥ μ + 1σ (32,0), khung cao nhất 7 ngày là 16:00",
    input: with_({ stressDays: stressHistory(stressDay(1, 45, { peaks: { 16: 70 } })), energyToday: energyDay(64.2) }),
    expect: {
      driver: "recovery_green",
      items: ["Thở chậm 5 phút, khoảng 6 nhịp/phút, lúc 16:00"],
      notSkipped: ["stress_breathing", "stress_energy", "energy_rest"],
      facts: {
        stress: { yesterdayAvg: 45, yesterdayHighPct: 0, avgThreshold: 32, highPctThreshold: 1, triggered: true, breathingAt: "16:00", breathingWindow: "peak_hour" },
        energy: { at1400: 64.2, low: false },
      },
    },
  },
  {
    name: "10.6 thở chậm: TB bình thường nhưng dải Cao hôm qua 12% ≥ μ + 1σ (1,0%)",
    input: with_({ stressDays: stressHistory(stressDay(1, 30, { highPct: 12 })) }),
    expect: { driver: "recovery_green", items: ["lúc 16:00"], facts: { stress: { yesterdayAvg: 30, yesterdayHighPct: 12, avgThreshold: 32, highPctThreshold: 1, triggered: true, breathingAt: "16:00", breathingWindow: "peak_hour" } } },
  },
  {
    name: "10.6 biên: Căng thẳng TB hôm qua đúng 32,0 = μ + 1σ thì bật",
    input: with_({ stressDays: stressHistory(stressDay(1, 32)) }),
    expect: { driver: "recovery_green", items: ["Thở chậm 5 phút"] },
  },
  {
    name: "10.6 biên: Căng thẳng TB hôm qua 31,9 < μ + 1σ thì không gợi ý thở",
    input: with_({ stressDays: stressHistory(stressDay(1, 31.9)) }),
    expect: {
      driver: "recovery_green",
      absent: ["Thở chậm"],
      notSkipped: ["stress_breathing"],
      facts: { stress: { yesterdayAvg: 31.9, yesterdayHighPct: 0, avgThreshold: 32, highPctThreshold: 1, triggered: false, breathingAt: null, breathingWindow: null } },
    },
  },
  {
    name: "10.6 thiếu một ngày trong 7 ngày gần nhất: gợi ý giữa buổi chiều 15:00",
    input: with_({ stressDays: stressHistory(stressDay(1, 45), { skip: [4] }) }),
    expect: { driver: "recovery_green", items: ["lúc 15:00"], facts: { stress: { yesterdayAvg: 45, yesterdayHighPct: 0, avgThreshold: 32, highPctThreshold: 1, triggered: true, breathingAt: "15:00", breathingWindow: "default" } } },
  },
  {
    name: "10.6 khung giờ: giờ ngoài 08:00–20:00 (07:00, 21:00) bị bỏ dù cao hơn",
    input: with_({ stressDays: stressHistory(stressDay(1, 45, { peaks: { 7: 100, 20: 100, 10: 50 } })) }),
    expect: { driver: "recovery_green", items: ["lúc 16:00"], absent: ["lúc 07:00", "lúc 20:00", "lúc 21:00"] },
  },
  {
    name: "10.6 khung giờ hoà: chọn giờ sớm hơn",
    input: with_({ stressDays: stressHistory(stressDay(1, 45, { peaks: { 9: 60, 16: 30 } })).map((d) => (d.date === shift(DATE, -1) ? d : { ...d, series: d.series.map(([m, v]) => [m, Math.floor(m / 60) === 9 || Math.floor(m / 60) === 16 ? 60 : v === null ? null : Math.min(v, 30)] as [number, number | null]) })) }),
    expect: { driver: "recovery_green", items: ["lúc 09:00"] },
  },
  {
    name: "10.6 nền Căng thẳng mới 5 ngày (đang học): bỏ luật thở, ghi facts.skipped",
    input: with_({ stressDays: stressHistory(stressDay(1, 80), { count: 5 }) }),
    expect: { driver: "recovery_green", absent: ["Thở chậm"], skipped: ["stress_breathing"], facts: { stress: null } },
  },
  {
    name: "10.6 không có Căng thẳng hôm qua: bỏ luật thở, ghi facts.skipped",
    input: with_({ stressDays: stressHistory(null) }),
    expect: { driver: "recovery_green", skipped: ["stress_breathing"], facts: { stress: null } },
  },
  {
    name: "10.6 dải đỏ vẫn là driver khi Căng thẳng cao: không đổi thứ tự ưu tiên",
    input: with_({ ...red, stressDays: stressHistory(stressDay(1, 60)) }),
    expect: { driver: "recovery_red", target: { min: null, max: 10 }, items: ["Đi bộ 30 phút vùng 1", "lúc 16:00"] },
  },
  // ---- §10.6 Năng lượng 14:00 ----
  {
    name: "10.6 Năng lượng 14:00 còn 27 ở dải xanh: nghỉ 10–20 phút, bỏ cường độ cao, driver giữ nguyên",
    input: with_({ stressDays: stressHistory(stressDay(1, 30)), energyToday: energyDay(27.4) }),
    expect: {
      driver: "recovery_green",
      headline: "Năng lượng thấp: hôm nay tập nhẹ",
      items: ["Năng lượng lúc 14:00 còn 27: nghỉ 10–20 phút", "không tập cường độ cao"],
      absent: ["Vùng 4 môn"],
      facts: { energy: { at1400: 27.4, low: true } },
    },
  },
  {
    name: "10.6 Năng lượng 14:00 thấp ở dải vàng: thêm dòng nghỉ, giữ dòng vùng 2 và câu mở đầu",
    input: with_({ ...yellow, energyToday: energyDay(18) }),
    expect: { driver: "recovery_yellow", headline: "Hồi phục vừa: tập nhẹ vùng 2", items: ["Vùng 2, 30–45 phút", "còn 18: nghỉ 10–20 phút"], skipped: ["stress_breathing"] },
  },
  {
    name: "10.6 biên: Năng lượng 14:00 đúng 30 thì không thấp",
    input: with_({ energyToday: energyDay(30) }),
    expect: { driver: "recovery_green", items: ["Vùng 4 môn"], absent: ["nghỉ 10–20 phút"], facts: { energy: { at1400: 30, low: false } } },
  },
  {
    name: "10.6 biên: Năng lượng 14:00 29,6 hiển thị 30 nên không thấp",
    input: with_({ energyToday: energyDay(29.6) }),
    expect: { driver: "recovery_green", items: ["Vùng 4 môn"], absent: ["nghỉ 10–20 phút"], facts: { energy: { at1400: 29.6, low: false } } },
  },
  {
    name: "10.6 biên: Năng lượng 14:00 29,4 hiển thị 29 thì thấp",
    input: with_({ energyToday: energyDay(29.4) }),
    expect: { driver: "recovery_green", items: ["còn 29: nghỉ 10–20 phút"], facts: { energy: { at1400: 29.4, low: true } } },
  },
  {
    name: "10.6 chưa tới 14:00 (chuỗi chưa có điểm phút 840): bỏ luật Năng lượng, ghi facts.skipped",
    input: with_({ energyToday: energyDay(null) }),
    expect: { driver: "recovery_green", skipped: ["energy_rest"], notSkipped: ["stress_energy"], facts: { energy: null } },
  },
  {
    name: "10.6 không có Năng lượng hôm nay: bỏ luật Năng lượng, ghi facts.skipped",
    input: with_({ stressDays: [], energyToday: null }),
    expect: { driver: "recovery_green", skipped: ["energy_rest", "stress_breathing"] },
  },
  {
    name: "10.6 ốm vẫn thắng: Căng thẳng cao và Năng lượng thấp chỉ thêm dòng, Strain mục tiêu ≤ 8",
    input: with_({ illnessSigns: true, recovery: { value: 38, zone: "yellow" }, target: { min: 7, max: 10, cap: 8 }, stressDays: stressHistory(stressDay(1, 60)), energyToday: energyDay(22) }),
    expect: { driver: "illness", target: { min: null, max: 8 }, items: ["Nghỉ hoàn toàn", "lúc 16:00", "còn 22: nghỉ 10–20 phút"] },
  },
  { name: "lỗi: Năng lượng của ngày khác", input: with_({ energyToday: energyDay(40, "2026-12-10") }), expect: { driver: "none", throws: true } },
  { name: "lỗi: Căng thẳng TB 120", input: with_({ stressDays: [stressDay(1, 120)] }), expect: { driver: "none", throws: true } },
  // ---- lỗi đầu vào ----
  { name: "lỗi: Hồi phục 120", input: with_({ recovery: { value: 120, zone: "green" } }), expect: { driver: "none", throws: true } },
  { name: "lỗi: dải xanh không khớp Hồi phục 50", input: with_({ recovery: { value: 50, zone: "green" } }), expect: { driver: "none", throws: true } },
  { name: "lỗi: cân nặng 0", input: with_({ weightKg: 0 }), expect: { driver: "none", throws: true } },
  { name: "lỗi: giờ ngủ 25:00", input: with_({ bedtime: "25:00" }), expect: { driver: "none", throws: true } },
  { name: "lỗi: ngày sai dạng", input: with_({ date: "11/12/2026" }), expect: { driver: "none", throws: true } },
];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function check(c: Case): { failures: string[]; actual: Recommendation | null } {
  const failures: string[] = [];
  const e = c.expect;
  let actual: Recommendation;
  try {
    actual = recommend(c.input);
  } catch (err) {
    if (e.throws && err instanceof RangeError) return { failures, actual: null };
    failures.push(`ném lỗi ngoài dự kiến: ${(err as Error).message}`);
    return { failures, actual: null };
  }
  if (e.throws) {
    failures.push("đáng lẽ phải ném RangeError");
    return { failures, actual };
  }

  const parsed = RecommendationSchema.safeParse(actual);
  if (!parsed.success) failures.push(`không hợp lệ với RecommendationSchema: ${parsed.error.issues[0]?.message}`);
  if (actual.status !== (e.status ?? "ready")) failures.push(`status ${actual.status}`);
  if (actual.driver !== e.driver) failures.push(`driver ${actual.driver}, cần ${e.driver}`);
  if (e.headline !== undefined && actual.headline !== e.headline) failures.push(`headline "${actual.headline}", cần "${e.headline}"`);
  if (e.target !== undefined && !same(actual.targetStrain, e.target)) {
    failures.push(`targetStrain ${JSON.stringify(actual.targetStrain)}, cần ${JSON.stringify(e.target)}`);
  }
  const texts = actual.items.map((i) => i.text);
  for (const s of e.items ?? []) if (!texts.some((t) => t.includes(s))) failures.push(`thiếu dòng chứa "${s}"`);
  for (const s of e.absent ?? []) if (texts.some((t) => t.includes(s))) failures.push(`không được có dòng chứa "${s}"`);
  if (e.alerts !== undefined && !same(actual.facts.alerts.map((a) => a.code), e.alerts)) {
    failures.push(`alerts ${JSON.stringify(actual.facts.alerts.map((a) => a.code))}, cần ${JSON.stringify(e.alerts)}`);
  }
  const skippedRules = actual.facts.skipped.map((s) => s.rule);
  for (const r of e.skipped ?? []) if (!skippedRules.includes(r)) failures.push(`facts.skipped thiếu ${r}`);
  for (const r of e.notSkipped ?? []) if (skippedRules.includes(r)) failures.push(`facts.skipped không được có ${r}`);
  for (const [k, v] of Object.entries(e.facts ?? {})) {
    const got = (actual.facts as unknown as Record<string, unknown>)[k];
    if (!same(got, v)) failures.push(`facts.${k} = ${JSON.stringify(got)}, cần ${JSON.stringify(v)}`);
  }
  if (actual.headline.length > RECOMMEND.maxLength.headline) failures.push(`headline ${actual.headline.length} ký tự`);
  const first = texts[0];
  if (first !== undefined && first.length > RECOMMEND.maxLength.firstItem) failures.push(`dòng đầu ${first.length} ký tự`);

  const again = recommend(c.input);
  if (!same(actual, again)) failures.push("hai lần chạy cho kết quả khác nhau");
  return { failures, actual };
}

function main(): void {
  let failed = 0;
  for (const c of CASES) {
    const { failures, actual } = check(c);
    const e = c.expect;
    console.log(`\n[${failures.length === 0 ? "PASS" : "FAIL"}] ${c.name}`);
    console.log(
      `  kỳ vọng: ${e.throws ? "ném RangeError" : `driver=${e.driver}` + (e.target !== undefined ? ` targetStrain=${JSON.stringify(e.target)}` : "")}`,
    );
    if (actual !== null) {
      console.log(`  thực tế: status=${actual.status} driver=${actual.driver} targetStrain=${JSON.stringify(actual.targetStrain)}`);
      console.log(`  headline: ${actual.headline} (${actual.headline.length} ký tự)`);
      for (const item of actual.items) console.log(`  - [${item.kind}] ${item.text}`);
      console.log(`  skipped: ${actual.facts.skipped.map((s) => s.rule).join(", ") || "—"}`);
    } else if (e.throws) {
      console.log("  thực tế: ném RangeError");
    }
    for (const f of failures) console.log(`  ! ${f}`);
    if (failures.length > 0) failed++;
  }

  // Tính xác định: chạy lại toàn bộ bộ đầu vào và so JSON.
  const run = () => JSON.stringify(CASES.filter((c) => !c.expect.throws).map((c) => recommend(c.input)));
  const deterministic = run() === run();
  console.log(`\n[${deterministic ? "PASS" : "FAIL"}] cùng đầu vào cho cùng kết quả (toàn bộ ${CASES.length} ca, so JSON.stringify)`);
  if (!deterministic) failed++;

  console.log(`\nTổng: ${CASES.length + 1} ca, ${failed} FAIL.`);
  if (failed > 0) process.exitCode = 1;
}

main();
