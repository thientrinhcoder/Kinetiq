// Căng thẳng trong ngày (Spec §16). Hàm thuần, không I/O.
//
// Cố ý KHÔNG import gì từ `strain.ts` và không đọc `STRAIN`: ngưỡng vận động của Căng thẳng
// (`STRESS.motionReserve`) là tham số riêng, tách hẳn khỏi ngưỡng TRIMP của Strain. Căng thẳng đo căng thẳng
// tinh thần lúc không vận động; Strain tính cả vận động sinh hoạt.
import { STRESS, VALIDITY } from "./params/v1.js";
import type { HrSample, ScoreFlag } from "./types.js";

export type StressBand = "rest" | "low" | "medium" | "high";

export type StressDurationKey = StressBand | "activity" | "uncategorized";

/** Tham số của hàm tính; mặc định là `STRESS`. Khai báo kiểu rộng để test đổi từng giá trị. */
export interface StressParams {
  smoothHalfWidthMinutes: number;
  sampleMinutes: number;
  reserveFloor: number;
  reserveCeil: number;
  motionReserve: number;
  postActivityMinutes: number;
  bandMax: { rest: number; low: number; medium: number };
  seriesMinutes: number;
  maxWindowMinutes: number;
  maxWindowMinSamples: number;
}

export interface StressInput {
  /** Mẫu nhịp tim 2 phút; mẫu ngoài cửa sổ vẫn dùng làm hàng xóm khi làm mượt ở mép cửa sổ. */
  samples: readonly HrSample[];
  /** μ_rhr: nền nhịp nghỉ (hoặc `profile.hr_rest_used` khi chưa có nền). `null` thì không tính được. */
  hrRestBpm: number | null;
  hrMaxBpm: number | null;
  /** Cửa sổ ngày sinh lý `[thức dậy, đi ngủ đêm kế)`, mẫu thuộc `[start, end)`. */
  window: { start: Date; end: Date };
  /** Giấc ngủ chính và ngủ trưa (có giờ); mẫu trong khoảng (gồm cả hai đầu) bị bỏ. */
  sleepWindows: readonly { start: Date; end: Date }[];
  /** Hoạt động đã ghi; hàm tự cộng đệm sau tập (`postActivityMinutes`). */
  activities: readonly { start: Date; end: Date }[];
  /**
   * Giấc ngủ chính của đêm trước ngày này (kết thúc ở đầu cửa sổ), để tính `sleepAvg`. `samples` phải phủ
   * giấc ngủ đó. Bỏ trống thì `sleepAvg` là `null`.
   */
  mainSleep?: { start: Date; end: Date } | null;
  /** Nhịp nghỉ lấy từ hồ sơ vì nền chưa đủ 7 ngày (Spec §16.2): gắn cờ `provisional`. */
  hrRestProvisional?: boolean;
}

export interface StressPoint {
  /** Đầu ô 10 phút, ISO 8601 UTC. */
  ts: string;
  /** Trung bình S(t) của các mẫu được tính trong ô; `null` khi ô chỉ có mẫu vận động. */
  value: number | null;
  state: "scored" | "motion";
}

export interface StressResult {
  /** `stress.avg`: trung bình S(t) các mẫu được tính; `null` khi không có mẫu nào. */
  avg: number | null;
  /** `stress.max`: trung bình trượt lớn nhất; `null` khi không cửa sổ nào đủ mẫu. */
  max: number | null;
  /**
   * `stress.sleep_avg`: trung bình S(t) cùng công thức trên các mẫu trong `mainSleep`, không loại mẫu vận
   * động, không gộp vào `avg`. `null` khi không có mẫu nào.
   */
  sleepAvg: number | null;
  /** Thời gian theo dải, giây. `uncategorized` = phần cửa sổ không có mẫu nào xếp dải. */
  durationSec: Record<StressDurationKey, number>;
  /** Số mẫu nhịp tim trong cửa sổ × 2 phút / độ dài cửa sổ, tối đa 1. */
  coverage: number;
  scoredSamples: number;
  series: StressPoint[];
  flags: ScoreFlag[];
}

const MIN_MS = 60_000;

const emptyDurations = (): Record<StressDurationKey, number> => ({
  rest: 0,
  low: 0,
  medium: 0,
  high: 0,
  activity: 0,
  uncategorized: 0,
});

function median(sorted: number[]): number {
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function bandOf(s: number, p: StressParams): StressBand {
  if (s <= p.bandMax.rest) return "rest";
  if (s <= p.bandMax.low) return "low";
  if (s <= p.bandMax.medium) return "medium";
  return "high";
}

/** Mẫu hợp lệ theo Spec §3.1, sắp tăng dần theo thời điểm. */
function validSamples(samples: readonly HrSample[]): { t: number; bpm: number }[] {
  const { min, max } = VALIDITY.hrSampleBpm;
  return samples
    .map((s) => ({ t: s.ts.getTime(), bpm: s.bpm }))
    .filter((s) => Number.isFinite(s.t) && Number.isFinite(s.bpm) && s.bpm >= min && s.bpm <= max)
    .sort((a, b) => a.t - b.t);
}

/**
 * Căng thẳng ngày (Spec §16).
 *
 * - `hr_s(t)` = trung vị nhịp tim trong ±5 phút quanh t (chính mẫu, tối đa 5 mẫu 2 phút).
 * - `x(t) = clamp((hr_s − HRrest) / (HRmax − HRrest), 0, 1)`.
 * - Bỏ mẫu trong giấc ngủ. Xếp "vận động" (không tính stress) khi mẫu nằm trong hoạt động hoặc 30 phút sau,
 *   hoặc `x ≥ STRESS.motionReserve`.
 * - `S = 100 × clamp((x − 0,04) / (0,26 − 0,04), 0, 1)`; dải theo S chưa làm tròn, cận trên gồm cả cận.
 * - Mẫu trong `mainSleep` tính cùng công thức S nhưng chỉ vào `sleepAvg`, không vào điểm ngày.
 * - Mỗi mẫu đại diện 2 phút. Độ phủ dưới 60% cửa sổ thì gắn `low_wear_coverage` nhưng vẫn tính.
 * - Thiếu HRrest/HRmax hoặc HRmax ≤ HRrest: không tính, cờ `stress_not_computable`.
 */
export function computeDayStress(input: StressInput, params: StressParams = STRESS): StressResult {
  const { hrRestBpm, hrMaxBpm } = input;
  const from = input.window.start.getTime();
  const to = input.window.end.getTime();
  const windowSec = (to - from) / 1000;
  const sampleSec = params.sampleMinutes * 60;
  const flags = new Set<ScoreFlag>();
  if (input.hrRestProvisional) flags.add("provisional");

  const series = validSamples(input.samples);
  const inWindow = (t: number) => t >= from && t < to;
  const coverage = windowSec > 0 ? Math.min(1, (series.filter((s) => inWindow(s.t)).length * sampleSec) / windowSec) : 0;
  if (coverage < VALIDITY.wearCoverageMin) flags.add("low_wear_coverage");

  const durationSec = emptyDurations();
  durationSec.uncategorized = Math.max(0, windowSec);
  const base = { avg: null, max: null, sleepAvg: null, durationSec, coverage, scoredSamples: 0, series: [] as StressPoint[] };

  const reserve = hrMaxBpm !== null && hrRestBpm !== null ? hrMaxBpm - hrRestBpm : NaN;
  if (hrRestBpm === null || !Number.isFinite(hrRestBpm) || !(reserve > 0) || !(windowSec > 0)) {
    flags.add("stress_not_computable");
    return { ...base, flags: [...flags] };
  }

  const halfMs = params.smoothHalfWidthMinutes * MIN_MS;
  const postMs = params.postActivityMinutes * MIN_MS;
  const bucketMs = params.seriesMinutes * MIN_MS;
  const span = params.reserveCeil - params.reserveFloor;

  const sleepFrom = input.mainSleep?.start.getTime() ?? NaN;
  const sleepTo = input.mainSleep?.end.getTime() ?? NaN;
  let sleepSum = 0;
  let sleepCount = 0;
  const scored: { t: number; s: number }[] = [];
  const buckets = new Map<number, { sum: number; n: number; motion: boolean }>();
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < series.length; i += 1) {
    const t = series[i]!.t;
    // Cả hai con trỏ chỉ tiến: t tăng dần nên cửa sổ [t − 5', t + 5'] trượt về phía sau.
    while (series[lo]!.t < t - halfMs) lo += 1;
    while (hi < series.length && series[hi]!.t <= t + halfMs) hi += 1;
    const inMainSleep = t >= sleepFrom && t <= sleepTo;
    if (!inMainSleep) {
      if (!inWindow(t)) continue;
      if (input.sleepWindows.some((w) => t >= w.start.getTime() && t <= w.end.getTime())) continue;
    }

    const hrS = median(series.slice(lo, hi).map((s) => s.bpm).sort((a, b) => a - b));
    const x = Math.min(1, Math.max(0, (hrS - hrRestBpm) / reserve));
    if (inMainSleep) {
      sleepSum += 100 * Math.min(1, Math.max(0, (x - params.reserveFloor) / span));
      sleepCount += 1;
      continue;
    }
    const inActivity = input.activities.some((a) => t >= a.start.getTime() && t <= a.end.getTime() + postMs);
    const key = Math.floor(t / bucketMs) * bucketMs;
    const bucket = buckets.get(key) ?? { sum: 0, n: 0, motion: false };
    buckets.set(key, bucket);

    if (inActivity || x >= params.motionReserve) {
      durationSec.activity += sampleSec;
      bucket.motion = true;
      continue;
    }
    const s = 100 * Math.min(1, Math.max(0, (x - params.reserveFloor) / span));
    scored.push({ t, s });
    durationSec[bandOf(s, params)] += sampleSec;
    bucket.sum += s;
    bucket.n += 1;
  }

  const classified = durationSec.rest + durationSec.low + durationSec.medium + durationSec.high + durationSec.activity;
  durationSec.uncategorized = Math.max(0, windowSec - classified);

  const avg = scored.length > 0 ? scored.reduce((sum, p) => sum + p.s, 0) / scored.length : null;

  // Trung bình trượt (t − 30', t] lấy mỗi mẫu được tính làm mốc cuối; cần đủ mẫu để không nâng đỉnh lẻ.
  const windowMs = params.maxWindowMinutes * MIN_MS;
  let max: number | null = null;
  let start = 0;
  let sum = 0;
  for (let end = 0; end < scored.length; end += 1) {
    sum += scored[end]!.s;
    while (scored[start]!.t <= scored[end]!.t - windowMs) {
      sum -= scored[start]!.s;
      start += 1;
    }
    const count = end - start + 1;
    if (count >= params.maxWindowMinSamples) max = Math.max(max ?? -Infinity, sum / count);
  }

  const points: StressPoint[] = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([key, b]) => ({
      ts: new Date(key).toISOString(),
      value: b.n > 0 ? b.sum / b.n : null,
      state: b.n > 0 ? "scored" : "motion",
    }));

  return { avg, max, sleepAvg: sleepCount > 0 ? sleepSum / sleepCount : null, durationSec, coverage, scoredSamples: scored.length, series: points, flags: [...flags] };
}
