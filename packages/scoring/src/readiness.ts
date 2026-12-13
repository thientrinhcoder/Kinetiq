// Sẵn sàng tập (Spec §20). Hàm thuần, không I/O.
//
// Sáu thành phần quy về 0–100 (100 là tốt nhất), điểm là trung bình có trọng số của các thành phần có dữ liệu.
// Cần Hồi phục và ít nhất `READINESS.minComponents` thành phần; thiếu thì không có điểm. Thành phần thiếu thì trọng số
// chia lại cho phần còn lại và được liệt kê ở `missing`.
import { normalCdf } from "./normal-cdf.js";
import { READINESS } from "./params/v1.js";
import type { SessionLoadSource } from "./training-status.js";

export type ReadinessKey = "recovery" | "sleep_score" | "sleep_debt" | "load" | "recovery_time" | "stress";

/** Thứ tự hiển thị và lưu của sáu thành phần. */
export const READINESS_KEYS: readonly ReadinessKey[] = [
  "recovery",
  "sleep_score",
  "sleep_debt",
  "load",
  "recovery_time",
  "stress",
];

export type ReadinessBand = "very_ready" | "ready" | "moderate" | "low";

const WEIGHT_OF: Record<ReadinessKey, number> = {
  recovery: READINESS.weights.recovery,
  sleep_score: READINESS.weights.sleepScore,
  sleep_debt: READINESS.weights.sleepDebt,
  load: READINESS.weights.load,
  recovery_time: READINESS.weights.recoveryTime,
  stress: READINESS.weights.stress,
};

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const isNumber = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x);

/** Điểm tải theo ACWR cuối ngày hôm trước: 100 tới 1,3 · 50 tại 1,5 · 0 từ 2,0. Tải thấp không bị trừ. */
export function loadScore(acwr: number): number {
  const { fullUntil, halfAt, zeroAt } = READINESS.load;
  if (acwr <= fullUntil) return 100;
  if (acwr <= halfAt) return 100 - (50 * (acwr - fullUntil)) / (halfAt - fullUntil);
  return Math.max(0, 50 - (50 * (acwr - halfAt)) / (zeroAt - halfAt));
}

/** Điểm nợ ngủ: 100 khi không nợ, 0 khi nợ từ 60 phút (nợ có trọng số đã bị chặn ở 60 phút ở Spec §5.1). */
export function sleepDebtScore(debtMin: number): number {
  return 100 * (1 - clamp(debtMin, 0, READINESS.sleepDebtMaxMin) / READINESS.sleepDebtMaxMin);
}

/** Điểm thời gian hồi phục: 100 khi không còn giờ nào, 0 khi còn từ 48 giờ. */
export function recoveryTimeScore(hours: number): number {
  return 100 * clamp(1 - hours / READINESS.recoveryTime.zeroScoreAtHours, 0, 1);
}

/** Điểm căng thẳng hôm qua theo z so với nền 28 ngày: 100 × Φ(−z); thấp hơn nền thì cao hơn 50. */
export function stressZScore(z: number): number {
  return 100 * normalCdf(-z);
}

/** Dải theo điểm đã làm tròn (Spec §2.5, §20.4). */
export function readinessBand(value: number): ReadinessBand {
  const rounded = Math.round(value);
  if (rounded >= READINESS.bandMin.veryReady) return "very_ready";
  if (rounded >= READINESS.bandMin.ready) return "ready";
  if (rounded >= READINESS.bandMin.moderate) return "moderate";
  return "low";
}

/** Một buổi đã kết thúc, đủ thông tin để tính giờ hồi phục. */
export interface RecoverySession {
  id: string;
  type: string;
  name: string | null;
  endAt: Date;
  /** Tải buổi (Training Load Garmin hoặc TRIMP buổi); buổi không có tải không đưa vào đây. */
  load: number;
  source: SessionLoadSource;
}

export interface RecoverySessionRemaining {
  id: string;
  type: string;
  name: string | null;
  /** ISO 8601 UTC. */
  endAt: string;
  load: number;
  source: SessionLoadSource;
  /** Giờ cần hồi phục của riêng buổi này: min(72, 0,4 × tải). */
  needHours: number;
  /** Số giờ từ lúc buổi kết thúc tới lúc thức dậy. */
  hoursSinceEnd: number;
  /** Giờ còn lại lúc thức dậy, luôn > 0. */
  remainingHours: number;
}

export interface RecoveryTimeResult {
  /** Giờ hồi phục còn lại lúc thức dậy, 0–96. */
  hours: number;
  /** Các buổi còn giờ hồi phục, nhiều nhất trước. */
  sessions: RecoverySessionRemaining[];
}

/**
 * Thời gian hồi phục còn lại lúc `wakeAt` (Spec §20.3): mỗi buổi cần min(72, 0,4 × tải) giờ trừ số giờ đã trôi qua;
 * buổi nặng nhất cộng đủ, các buổi còn lại cộng một nửa, trần 96 giờ. Chỉ xét buổi kết thúc trong 5 ngày trước
 * `wakeAt`. Ném `RangeError` khi `wakeAt` không phải thời điểm hợp lệ.
 */
export function recoveryTime(sessions: readonly RecoverySession[], wakeAt: Date): RecoveryTimeResult {
  const wake = wakeAt.getTime();
  if (!Number.isFinite(wake)) throw new RangeError("Giờ thức dậy không hợp lệ.");
  const p = READINESS.recoveryTime;
  const remaining: RecoverySessionRemaining[] = [];
  for (const s of sessions) {
    const end = s.endAt.getTime();
    if (!Number.isFinite(end) || !Number.isFinite(s.load) || s.load < 0) continue;
    if (end > wake || end < wake - p.lookbackDays * DAY_MS) continue;
    const needHours = Math.min(p.maxHoursPerSession, p.hoursPerLoad * s.load);
    const hoursSinceEnd = (wake - end) / HOUR_MS;
    const left = Math.max(0, needHours - hoursSinceEnd);
    if (left <= 0) continue;
    remaining.push({
      id: s.id,
      type: s.type,
      name: s.name,
      endAt: s.endAt.toISOString(),
      load: s.load,
      source: s.source,
      needHours,
      hoursSinceEnd,
      remainingHours: left,
    });
  }
  remaining.sort((a, b) => b.remainingHours - a.remainingHours);
  if (remaining.length === 0) return { hours: 0, sessions: [] };
  const largest = remaining[0]!.remainingHours;
  const total = remaining.reduce((sum, s) => sum + s.remainingHours, 0);
  const hours = Math.min(p.maxTotalHours, largest + p.extraSessionFactor * (total - largest));
  return { hours, sessions: remaining };
}

export interface ReadinessInput {
  /** Hồi phục của ngày (Spec §4, 0–100); không có thì không có điểm. */
  recovery: number | null;
  /** Sleep Score của Garmin cho đêm kết thúc sáng D, 0–100. */
  sleepScore: number | null;
  /** Nợ ngủ có trọng số của Spec §5.1, phút (0–60). */
  sleepDebtMin: number | null;
  /** ACWR cuối ngày D − 1 (Spec §19.1); null khi chuỗi tải chưa đủ 28 ngày. */
  acwr: number | null;
  /** Giờ hồi phục còn lại lúc thức dậy (`recoveryTime`); luôn có. */
  recoveryHours: number;
  /** z của stress.avg hôm qua so với nền 28 ngày; null khi thiếu. */
  stressZ: number | null;
}

/** Một thành phần đã dùng trong điểm. */
export interface ReadinessPart {
  key: ReadinessKey;
  /** Giá trị gốc: % (Hồi phục), điểm (Sleep Score), phút (nợ ngủ), tỷ lệ (ACWR), giờ (hồi phục), z (căng thẳng). */
  value: number;
  /** Điểm của thành phần, 0–100. */
  score: number;
  /** Trọng số danh nghĩa. */
  weight: number;
  /** Trọng số sau khi chia lại cho các thành phần có dữ liệu, tổng bằng 1. */
  share: number;
  /** Điểm thành phần này góp vào điểm tổng: `share × score`. */
  contribution: number;
}

export type ReadinessUnscoredReason = "no_recovery" | "too_few_components";

export interface ReadinessResult {
  /** 0–100, số thực; null khi không tính được. */
  value: number | null;
  band: ReadinessBand | null;
  /** Thành phần có dữ liệu, theo thứ tự `READINESS_KEYS`. */
  parts: ReadinessPart[];
  /** Thành phần không có dữ liệu. */
  missing: ReadinessKey[];
  reason: ReadinessUnscoredReason | null;
}

/** Điểm Sẵn sàng tập (Spec §20.2). Giá trị không hữu hạn coi như thiếu. */
export function computeReadiness(input: ReadinessInput): ReadinessResult {
  const raw: Record<ReadinessKey, { value: number; score: number } | null> = {
    recovery: isNumber(input.recovery) ? { value: input.recovery, score: clamp(input.recovery, 0, 100) } : null,
    sleep_score: isNumber(input.sleepScore) ? { value: input.sleepScore, score: clamp(input.sleepScore, 0, 100) } : null,
    sleep_debt: isNumber(input.sleepDebtMin) ? { value: input.sleepDebtMin, score: sleepDebtScore(input.sleepDebtMin) } : null,
    load: isNumber(input.acwr) ? { value: input.acwr, score: loadScore(input.acwr) } : null,
    recovery_time: isNumber(input.recoveryHours)
      ? { value: input.recoveryHours, score: recoveryTimeScore(input.recoveryHours) }
      : null,
    stress: isNumber(input.stressZ) ? { value: input.stressZ, score: stressZScore(input.stressZ) } : null,
  };
  const present = READINESS_KEYS.filter((k) => raw[k] !== null);
  const missing = READINESS_KEYS.filter((k) => raw[k] === null);
  const unscored = (reason: ReadinessUnscoredReason): ReadinessResult => ({ value: null, band: null, parts: [], missing, reason });
  if (raw.recovery === null) return unscored("no_recovery");
  if (present.length < READINESS.minComponents) return unscored("too_few_components");

  const totalWeight = present.reduce((sum, k) => sum + WEIGHT_OF[k], 0);
  const parts: ReadinessPart[] = present.map((key) => {
    const { value, score } = raw[key]!;
    const share = WEIGHT_OF[key] / totalWeight;
    return { key, value, score, weight: WEIGHT_OF[key], share, contribution: share * score };
  });
  const value = parts.reduce((sum, p) => sum + p.contribution, 0);
  return { value, band: readinessBand(value), parts, missing, reason: null };
}
