// Luật Căng thẳng và Năng lượng của khuyến nghị (Spec §10.6). Hàm thuần, không I/O.
//
// - Thở chậm: Căng thẳng TB hôm qua ≥ μ + 1σ (nền 28 ngày §2.2) hoặc tỷ lệ dải Cao hôm qua ≥ μ + 1σ thì
//   gợi ý thở chậm 5 phút (khoảng 6 nhịp/phút) vào khung 1 giờ có Căng thẳng TB cao nhất 7 ngày gần nhất,
//   chỉ xét 08:00–20:00; chưa đủ 7 ngày có Căng thẳng thì 15:00.
// - Năng lượng lúc 14:00 dưới 30: nghỉ 10–20 phút, không gợi ý tập cường độ cao trong ngày.
//
// Quy ước của cài đặt:
// - "Hôm qua" là ngày `date − 1`; nền của hôm qua lấy 28 ngày trước nó (không gồm nó), như §2.2.
// - Tỷ lệ dải Cao = thời gian dải Cao / thời gian có điểm (Nghỉ + Thấp + Vừa + Cao) lúc thức, theo phần trăm.
// - Một chỉ số chỉ dùng để bật luật khi nền của nó đã qua giai đoạn học (n ≥ 7).
// - Khung giờ: gộp mọi điểm S(t) có giá trị của 7 ngày gần nhất theo giờ đồng hồ, lấy trung bình mỗi giờ;
//   chọn giờ lớn nhất, hoà thì giờ sớm hơn. "Đủ 7 ngày" là cả 7 ngày đều có Căng thẳng TB.
// - Năng lượng lúc 14:00 là điểm phút 840 của chuỗi `EnergyDay.series` (lấy mẫu 10 phút); so ngưỡng 30 trên
//   số đã làm tròn hiển thị (§2.5).
import type { RecommendationEnergyFacts, RecommendationStressFacts } from "@kinetiq/contracts";
import { computeBaseline } from "../baseline.js";
import type { BaselineStats, BaselineValue, LocalDate } from "../types.js";
import { RECOMMEND } from "./params.js";
import type { RecommendEnergyDay, RecommendStressDay } from "./types.js";

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function shiftDate(date: LocalDate, days: number): LocalDate {
  const ms = DATE.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Ngày "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return new Date(ms + days * DAY_MS).toISOString().slice(0, 10);
}

const clockOf = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

/** Tỷ lệ dải Cao (%) trên thời gian có điểm lúc thức; `null` khi không có điểm nào. */
export function stressHighPct(day: Pick<RecommendStressDay, "durations">): number | null {
  const { rest, low, medium, high } = day.durations;
  const scored = rest + low + medium + high;
  return scored > 0 ? (high * 100) / scored : null;
}

function checkStressDays(days: readonly RecommendStressDay[]): void {
  for (const d of days) {
    shiftDate(d.date, 0);
    if (d.avg !== null && !(Number.isFinite(d.avg) && d.avg >= 0 && d.avg <= 100)) {
      throw new RangeError(`Căng thẳng TB ngày ${d.date} phải trong 0–100, nhận ${d.avg}.`);
    }
    for (const [band, sec] of Object.entries(d.durations)) {
      if (!(Number.isFinite(sec) && sec >= 0)) throw new RangeError(`Thời gian dải ${band} ngày ${d.date} phải không âm, nhận ${sec}.`);
    }
  }
}

/** Nền 28 ngày (§2.2) của Căng thẳng TB và của tỷ lệ dải Cao cho ngày `date` (không gồm `date`). */
export function stressBaselines(
  days: readonly RecommendStressDay[],
  date: LocalDate,
): { avg: BaselineStats; highPct: BaselineStats } {
  checkStressDays(days);
  const avg: BaselineValue[] = [];
  const highPct: BaselineValue[] = [];
  for (const d of days) {
    if (d.avg === null) continue;
    avg.push({ date: d.date, value: d.avg });
    const pct = stressHighPct(d);
    if (pct !== null) highPct.push({ date: d.date, value: pct });
  }
  const { sigmaFloor } = RECOMMEND.stress;
  return { avg: computeBaseline(avg, date, sigmaFloor.avg), highPct: computeBaseline(highPct, date, sigmaFloor.highPct) };
}

/** μ + 1σ khi nền đã qua giai đoạn học; `null` khi còn học. */
const thresholdOf = (s: BaselineStats): number | null =>
  s.stage === "learning" || s.mu === null || s.sigma === null ? null : s.mu + RECOMMEND.stress.sigmas * s.sigma;

/**
 * Khung 1 giờ có Căng thẳng TB cao nhất trong `lookbackDays` ngày trước `date`, chỉ xét
 * `[windowFromHour, windowToHour)`; `null` khi chưa đủ ngày hoặc không giờ nào có điểm.
 */
export function peakStressHour(days: readonly RecommendStressDay[], date: LocalDate): string | null {
  const { lookbackDays, windowFromHour, windowToHour } = RECOMMEND.stress;
  const wanted = new Set(Array.from({ length: lookbackDays }, (_, i) => shiftDate(date, -(i + 1))));
  const recent = new Map<LocalDate, RecommendStressDay>();
  for (const d of days) if (wanted.has(d.date) && d.avg !== null) recent.set(d.date, d);
  if (recent.size < lookbackDays) return null;

  const sums = new Map<number, { sum: number; n: number }>();
  for (const d of recent.values()) {
    for (const [minute, value] of d.series) {
      if (value === null || minute < windowFromHour * 60 || minute >= windowToHour * 60) continue;
      const hour = Math.floor(minute / 60);
      const acc = sums.get(hour) ?? { sum: 0, n: 0 };
      acc.sum += value;
      acc.n += 1;
      sums.set(hour, acc);
    }
  }
  let best: { hour: number; mean: number } | null = null;
  for (let hour = windowFromHour; hour < windowToHour; hour += 1) {
    const acc = sums.get(hour);
    if (!acc) continue;
    const mean = acc.sum / acc.n;
    if (best === null || mean > best.mean) best = { hour, mean };
  }
  return best === null ? null : clockOf(best.hour * 60);
}

export type StressRuleOutcome =
  | { status: "skipped"; reason: "stressYesterday" | "stressBaseline" }
  | { status: "evaluated"; facts: RecommendationStressFacts };

/** Luật thở chậm (§10.6) cho ngày `date`. */
export function evaluateStressRule(days: readonly RecommendStressDay[], date: LocalDate): StressRuleOutcome {
  const yesterdayDate = shiftDate(date, -1);
  const baselines = stressBaselines(days, yesterdayDate);
  const yesterday = days.find((d) => d.date === yesterdayDate && d.avg !== null);
  if (!yesterday || yesterday.avg === null) return { status: "skipped", reason: "stressYesterday" };

  const avgThreshold = thresholdOf(baselines.avg);
  const highPct = stressHighPct(yesterday);
  const highPctThreshold = highPct === null ? null : thresholdOf(baselines.highPct);
  if (avgThreshold === null && highPctThreshold === null) return { status: "skipped", reason: "stressBaseline" };

  const triggered =
    (avgThreshold !== null && yesterday.avg >= avgThreshold) ||
    (highPct !== null && highPctThreshold !== null && highPct >= highPctThreshold);
  const peak = triggered ? peakStressHour(days, date) : null;
  return {
    status: "evaluated",
    facts: {
      yesterdayAvg: yesterday.avg,
      yesterdayHighPct: highPct,
      avgThreshold,
      highPctThreshold,
      triggered,
      breathingAt: triggered ? (peak ?? RECOMMEND.stress.defaultClock) : null,
      breathingWindow: triggered ? (peak === null ? "default" : "peak_hour") : null,
    },
  };
}

/** Luật Năng lượng 14:00 (§10.6); `null` khi chuỗi hôm nay chưa có điểm 14:00. */
export function evaluateEnergyRule(energy: RecommendEnergyDay, date: LocalDate): RecommendationEnergyFacts | null {
  if (energy.date !== date) throw new RangeError(`Năng lượng ngày ${energy.date} không phải ngày đang khuyến nghị ${date}.`);
  const point = energy.series.find(([minute]) => minute === RECOMMEND.energy.atMinute);
  const level = point?.[1];
  if (level === null || level === undefined) return null;
  if (!Number.isFinite(level) || level < 5 || level > 100) throw new RangeError(`Năng lượng lúc 14:00 phải trong 5–100, nhận ${level}.`);
  // Xếp trên số đã làm tròn hiển thị (§2.5): 29,6 hiện `30` nên không tính là thấp.
  return { at1400: level, low: Math.round(level) < RECOMMEND.energy.lowBelow };
}
