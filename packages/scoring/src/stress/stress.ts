// Căng thẳng tự tính từ nhịp tim (Spec §16, duyệt nguyên văn 12/12/2026). Hàm thuần, không I/O.
//
// §16.1, mỗi bước 2 phút t:
//   hr_s(t) = trung vị các mẫu hợp lệ (30–230 bpm, §3.1) trong 5 bước quanh t (10 phút)
//   x(t)    = (hr_s(t) − μ_rhr) / (hr_max − μ_rhr), kẹp 0–1 như Strain (`heartRateReserve`)
//   loại    = trong giấc ngủ chính hoặc ngủ trưa | trong hoạt động hoặc tới hết 30 phút sau khi kết thúc
//           | x(t) ≥ 0,30 (vận động)
//   S(t)    = 100 × clamp((x − 0,04) / (0,26 − 0,04), 0, 1)
// §16.2, theo ngày: avg, max trượt 30 phút, thời gian theo dải + vận động + không đo, sleepAvg riêng,
// độ phủ dưới 60% giờ thức thì `lowWear`.
//
// Quy ước của cài đặt (ghi ở báo cáo luồng):
// - Lưới bước canh theo mốc 2 phút tuyệt đối (giờ Việt Nam lệch UTC số giờ chẵn nên phút luôn chẵn); mẫu
//   thuộc bước chứa thời điểm của nó. Bước không có mẫu hợp lệ của chính nó là "không đo", kể cả khi bước
//   bên cạnh có mẫu.
// - "Giờ thức" là các bước ngoài giấc ngủ chính và ngủ trưa.
// - Hoạt động loại tới hết phút thứ 30 sau khi kết thúc: mẫu ở phút 30 bị loại, ở phút 32 được tính.
// - `max`: với mỗi mẫu được tính, trung bình các mẫu được tính trong 30 phút bắt đầu từ nó; lấy lớn nhất.
import {
  BASELINE_DAYS_REQUIRED,
  STRESS_LOW_WEAR_COVERAGE_PCT,
  stressBandOf,
  type DerivedGap,
  type IntradaySeries,
  type ScoreCalibration,
  type StressDay,
  type StressDurations,
} from "@kinetiq/contracts";
import { median } from "../baseline.js";
import { ALGO_VERSION, STRESS, VALIDITY } from "../params/v1.js";
import { heartRateReserve } from "../strain.js";
import type { ActivityInput, BaselineStats, HrSample, LocalDate } from "../types.js";

const MIN_MS = 60_000;
const STEP_MS = STRESS.stepMinutes * MIN_MS;
/** Giờ Việt Nam là UTC+7 cố định, không có giờ mùa hè. */
const VN_OFFSET_MS = 7 * 60 * MIN_MS;
/** Biên phút của `IntradaySeries` (từ 00:00 hôm trước tới 00:00 ngày kia). */
const SERIES_MIN_MINUTE = -1440;
const SERIES_MAX_MINUTE = 2880;

export interface TimeInterval {
  start: Date;
  end: Date;
}

/** Nhịp nghỉ và nhịp tối đa đã chọn cho x(t). */
export interface DerivedHrParams {
  restBpm: number;
  maxBpm: number;
}

export interface StressSeriesInput {
  /** Ngày sinh lý D, `YYYY-MM-DD`; phút của chuỗi tính từ 00:00 giờ Việt Nam của ngày này. */
  date: LocalDate;
  /**
   * Khoảng tính `[start, end)`: từ đầu giấc ngủ chính của ngày D (hoặc 04:00 D khi không có) tới giờ đi
   * ngủ đêm D (`sleep_start` của ngày D + 1, hoặc 04:00 D + 1), cắt ở lần đồng bộ cuối nếu ngày chưa hết.
   */
  window: TimeInterval;
  /** Giấc ngủ chính của ngày D (kết thúc sáng D); `null` khi không có. */
  mainSleep: TimeInterval | null;
  /** Các giấc ngủ trưa trong khoảng tính. */
  naps: readonly TimeInterval[];
  /** Hoạt động đã ghi, gồm cả hoạt động kết thúc trong 30 phút trước `window.start`. */
  activities: readonly Pick<ActivityInput, "start" | "durationSec">[];
  /** Mẫu nhịp tim của khoảng tính, thêm 4 phút hai đầu cho trung vị; mẫu ngoài 30–230 bị bỏ. */
  samples: readonly HrSample[];
  hr: DerivedHrParams;
}

export type StressStepState = "sleep" | "nap" | "awake";

/**
 * Loại của bước cho thống kê Căng thẳng: `scored` được tính; `activity` trong hoặc sau hoạt động, hay
 * x ≥ 0,30; `unmeasured` thức mà không có mẫu; `sleep` giấc ngủ chính; `nap` ngủ trưa.
 */
export type StressStepKind = "scored" | "activity" | "unmeasured" | "sleep" | "nap";

export interface StressStep {
  /** Đầu bước. */
  at: Date;
  /** Phút từ 00:00 giờ Việt Nam của ngày D tại đầu bước. */
  minute: number;
  state: StressStepState;
  /** hr_s(t); `null` khi bước không có mẫu hợp lệ. */
  hr: number | null;
  x: number | null;
  /** S(t) khi có mẫu và x < 0,30, ở mọi trạng thái (khi ngủ dùng cho `sleepAvg`). */
  score: number | null;
  inActivity: boolean;
  /** Trong 30 phút sau khi một hoạt động kết thúc (tính cả phút thứ 30), ngoài mọi hoạt động. */
  afterActivity: boolean;
  kind: StressStepKind;
}

const isValidDate = (d: Date): boolean => d instanceof Date && Number.isFinite(d.getTime());

function checkInterval(i: TimeInterval, label: string): void {
  if (!isValidDate(i.start) || !isValidDate(i.end) || i.end.getTime() < i.start.getTime()) {
    throw new RangeError(`${label} phải có start, end hợp lệ và end không trước start.`);
  }
}

/** 00:00 giờ Việt Nam của ngày `YYYY-MM-DD`, ms; ném `RangeError` khi sai dạng hoặc không có thật. */
export function vnMidnightMs(date: LocalDate): number {
  const utc = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN;
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Ngày "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return utc - VN_OFFSET_MS;
}

/** S = 100 × clamp((x − 0,04) / (0,26 − 0,04), 0, 1). */
export function stressScore(x: number): number {
  const v = (x - STRESS.x0) / (STRESS.x1 - STRESS.x0);
  return 100 * Math.min(1, Math.max(0, v));
}

/**
 * Nhịp nghỉ cho Căng thẳng và Năng lượng (Spec §16.2) và giai đoạn hiệu chỉnh theo §2.2:
 * - nền nhịp nghỉ n ≥ 7: μ_rhr; n 7–13 là `provisional` (`Tạm tính`);
 * - n < 7: `profile.hr_rest_used` (30–110); không có thì trung vị các đêm đã có (cùng cách Strain §6.1);
 *   giai đoạn `learning`, giao diện ghi `Tạm tính`.
 * `hr` là `null` khi không chọn được nhịp nghỉ, thiếu HRmax hoặc HRmax không lớn hơn nhịp nghỉ: lớp gọi
 * không ghi Căng thẳng, Năng lượng cho ngày đó.
 */
export function resolveDerivedHr(args: {
  restingHr: BaselineStats;
  profileHrRestBpm: number | null;
  /** HRmax đã chọn theo `resolveHrMax`. */
  hrMaxBpm: number | null;
}): { hr: DerivedHrParams | null; calibration: ScoreCalibration; provisional: boolean } {
  const { restingHr, profileHrRestBpm, hrMaxBpm } = args;
  const calibration: ScoreCalibration = {
    stage: restingHr.stage,
    daysCollected: restingHr.n,
    daysRequired: BASELINE_DAYS_REQUIRED,
  };
  const { min, max } = VALIDITY.restingHrBpm;
  const profileRest =
    profileHrRestBpm !== null && Number.isFinite(profileHrRestBpm) && profileHrRestBpm >= min && profileHrRestBpm <= max
      ? profileHrRestBpm
      : null;
  const rest = restingHr.stage === "learning" ? (profileRest ?? restingHr.mu) : restingHr.mu;
  const hr =
    rest !== null && hrMaxBpm !== null && Number.isFinite(rest) && Number.isFinite(hrMaxBpm) && hrMaxBpm > rest
      ? { restBpm: rest, maxBpm: hrMaxBpm }
      : null;
  return { hr, calibration, provisional: restingHr.stage !== "full" };
}

const inside = (t: number, i: TimeInterval): boolean => t >= i.start.getTime() && t < i.end.getTime();

/** Chuỗi S(t) bước 2 phút của khoảng tính (Spec §16.1). Ném `RangeError` khi đầu vào sai. */
export function stressSeries(input: StressSeriesInput): StressStep[] {
  const midnight = vnMidnightMs(input.date);
  checkInterval(input.window, "Khoảng tính");
  if (input.mainSleep) checkInterval(input.mainSleep, "Giấc ngủ chính");
  input.naps.forEach((n, i) => checkInterval(n, `Ngủ trưa thứ ${i + 1}`));
  const { restBpm, maxBpm } = input.hr;
  if (!Number.isFinite(restBpm) || !Number.isFinite(maxBpm) || !(restBpm > 0) || !(maxBpm > restBpm)) {
    throw new RangeError(`Nhịp nghỉ và HRmax phải dương, HRmax lớn hơn nhịp nghỉ; nhận ${restBpm}, ${maxBpm}.`);
  }

  const activities = input.activities.map((a, i) => {
    if (!isValidDate(a.start) || !Number.isFinite(a.durationSec) || a.durationSec < 0) {
      throw new RangeError(`Hoạt động thứ ${i + 1} phải có giờ bắt đầu hợp lệ và thời lượng không âm.`);
    }
    const start = a.start.getTime();
    return { start, end: start + a.durationSec * 1000 };
  });

  // Mẫu hợp lệ theo chỉ số bước tuyệt đối.
  const { min, max } = VALIDITY.hrSampleBpm;
  const bySlot = new Map<number, number[]>();
  for (const s of input.samples) {
    if (!isValidDate(s.ts) || !Number.isFinite(s.bpm) || s.bpm < min || s.bpm > max) continue;
    const slot = Math.floor(s.ts.getTime() / STEP_MS);
    const list = bySlot.get(slot);
    if (list) list.push(s.bpm);
    else bySlot.set(slot, [s.bpm]);
  }
  const half = (STRESS.smoothingSteps - 1) / 2;
  const postMs = STRESS.postActivityMinutes * MIN_MS;
  const params = { hrRestBpm: restBpm, hrMaxBpm: maxBpm };

  const steps: StressStep[] = [];
  const first = Math.ceil(input.window.start.getTime() / STEP_MS);
  const endMs = input.window.end.getTime();
  for (let slot = first; slot * STEP_MS < endMs; slot += 1) {
    const t = slot * STEP_MS;
    const minute = Math.round((t - midnight) / MIN_MS);
    if (minute < SERIES_MIN_MINUTE || minute + STRESS.stepMinutes > SERIES_MAX_MINUTE) {
      throw new RangeError(`Khoảng tính vượt quá phạm vi chuỗi trong ngày của ${input.date}.`);
    }
    const state: StressStepState =
      input.mainSleep && inside(t, input.mainSleep) ? "sleep" : input.naps.some((n) => inside(t, n)) ? "nap" : "awake";

    let hr: number | null = null;
    if (bySlot.has(slot)) {
      const around: number[] = [];
      for (let k = slot - half; k <= slot + half; k += 1) around.push(...(bySlot.get(k) ?? []));
      hr = median(around);
    }
    const x = hr === null ? null : heartRateReserve(hr, params);
    const score = x !== null && x < STRESS.activityMinReserve ? stressScore(x) : null;
    const inActivity = activities.some((a) => t >= a.start && t < a.end);
    const afterActivity = !inActivity && activities.some((a) => t >= a.end && t - a.end <= postMs);

    let kind: StressStepKind;
    if (state !== "awake") kind = state;
    else if (inActivity || afterActivity) kind = "activity";
    else if (x === null) kind = "unmeasured";
    else if (x >= STRESS.activityMinReserve) kind = "activity";
    else kind = "scored";

    steps.push({ at: new Date(t), minute, state, hr, x, score, inActivity, afterActivity, kind });
  }
  return steps;
}

const mean = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((s, v) => s + v, 0) / values.length;

/** Trung bình trượt 30 phút lớn nhất của các mẫu được tính. */
function maxRollingMean(scored: readonly StressStep[]): number | null {
  const windowMs = STRESS.maxWindowMinutes * MIN_MS;
  let best: number | null = null;
  let j = 0;
  for (let i = 0; i < scored.length; i += 1) {
    const from = scored[i]!.at.getTime();
    if (j < i) j = i;
    while (j < scored.length && scored[j]!.at.getTime() < from + windowMs) j += 1;
    // Cộng lại từng cửa sổ thay vì cộng/trừ dần một tổng trượt: tổng trượt tích sai số số thực
    // (15 bước toàn 100 ra 100,00000000000001) và làm `max` vượt thang 0–100.
    let sum = 0;
    for (let k = i; k < j; k += 1) sum += scored[k]!.score!;
    const avg = sum / (j - i);
    if (best === null || avg > best) best = avg;
  }
  return best;
}

const GAP_KIND: Record<Exclude<StressStepKind, "scored">, DerivedGap["kind"]> = {
  activity: "activity",
  unmeasured: "unmeasured",
  sleep: "sleep",
  nap: "sleep",
};

/** Gộp các bước liền nhau cùng loại khoảng trống thành `DerivedGap`. */
export function gapsOf<T extends { minute: number }>(steps: readonly T[], kindOf: (s: T) => DerivedGap["kind"] | null): DerivedGap[] {
  const gaps: DerivedGap[] = [];
  for (const s of steps) {
    const kind = kindOf(s);
    if (kind === null) continue;
    const last = gaps[gaps.length - 1];
    if (last && last.kind === kind && last.endMin === s.minute) last.endMin = s.minute + STRESS.stepMinutes;
    else gaps.push({ kind, startMin: s.minute, endMin: s.minute + STRESS.stepMinutes });
  }
  return gaps;
}

/**
 * Căng thẳng của ngày sinh lý D (Spec §16.2) từ chuỗi `stressSeries`, đúng dạng `StressDay` của
 * `@kinetiq/contracts`. `calibration` lấy từ `resolveDerivedHr`.
 */
export function stressDay(args: {
  date: LocalDate;
  steps: readonly StressStep[];
  calibration: ScoreCalibration;
  /** Lần đồng bộ gần nhất. */
  updatedAt: Date;
}): StressDay {
  const { date, steps, calibration, updatedAt } = args;
  vnMidnightMs(date);
  if (!isValidDate(updatedAt)) throw new RangeError("updatedAt phải là thời điểm hợp lệ.");

  const stepSec = STRESS.stepMinutes * 60;
  const durations: StressDurations = { rest: 0, low: 0, medium: 0, high: 0, activity: 0, unmeasured: 0 };
  const scored: StressStep[] = [];
  let awake = 0;
  let measuredAwake = 0;
  for (const s of steps) {
    if (s.state !== "awake") continue;
    awake += 1;
    if (s.hr !== null) measuredAwake += 1;
    if (s.kind === "scored") {
      scored.push(s);
      durations[stressBandOf(s.score!)] += stepSec;
    } else if (s.kind === "activity" || s.kind === "unmeasured") {
      durations[s.kind] += stepSec;
    }
  }

  // Nhân trước rồi chia để độ phủ đúng 60% ra đúng 60, không lệch số thực. Chưa có bước thức nào (đồng bộ
  // ngay sau giờ dậy) thì độ phủ chưa xác định: ghi 0 nhưng không gắn `lowWear`.
  const coveragePct = awake === 0 ? 0 : (measuredAwake * 100) / awake;
  const avg = mean(scored.map((s) => s.score!));
  const sleepScores = steps.filter((s) => s.state === "sleep" && s.score !== null).map((s) => s.score!);
  const series: IntradaySeries = steps.map((s) => [s.minute, s.kind === "scored" ? s.score : null]);

  return {
    date,
    algoVersion: ALGO_VERSION,
    avg,
    // Chia ngày thành các cửa sổ 30 phút liên tiếp thì trung bình ngày là trung bình có trọng số của chúng,
    // nên cửa sổ cao nhất không thể thấp hơn trung bình ngày; kẹp lại để sai số số thực không phá điều này.
    max: avg === null ? null : Math.max(maxRollingMean(scored) ?? avg, avg),
    sleepAvg: mean(sleepScores),
    band: avg === null ? null : stressBandOf(avg),
    durations,
    coveragePct,
    lowWear: awake > 0 && coveragePct < STRESS_LOW_WEAR_COVERAGE_PCT,
    calibration,
    series,
    gaps: gapsOf(steps, (s) => (s.kind === "scored" ? null : GAP_KIND[s.kind])),
    updatedAt: updatedAt.toISOString(),
  };
}
