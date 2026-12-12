// Năng lượng tự tính (Spec §17, duyệt nguyên văn 12/12/2026). Hàm thuần, không I/O.
//
// §17.1, cùng bước 2 phút với Căng thẳng (dt = 1/30 giờ):
//   nạp_ngủ = (80 / nhu cầu ngủ giờ) × (0,5 + 0,5 × R/100), R thiếu thì 50
//   ngủ giấc chính +nạp_ngủ · ngủ trưa +0,5 × nạp_ngủ · nghỉ (S ở dải Nghỉ liên tục ≥ 20 phút) +1,5
//   thức, có S −(2 + 4 × S/100) · vận động (x ≥ 0,30 hoặc trong hoạt động) −(2 + 20 × x)
//   không có mẫu nhịp tim −2 (ước tính)
//   E(t) = clamp(E(t − dt) + ΔE, 5, 100)
// Khởi tạo E = 50; số dư mang sang ngày sau; thiếu mẫu quá 24 giờ liên tục thì đặt lại 50 khi có mẫu trở
// lại và hiệu chỉnh lại ba ngày.
//
// Quy ước của cài đặt (ghi ở báo cáo luồng):
// - Nghỉ: cả chuỗi bước liền nhau có S ở dải Nghỉ (làm tròn ≤ 25) dài ≥ 20 phút đều nạp +1,5, kể cả 20
//   phút đầu (test vector §17.3: nghỉ 0,8 giờ nạp đúng 1,2). Chuỗi ngắn hơn rút theo S.
// - 30 phút sau hoạt động chỉ bị loại khỏi thống kê Căng thẳng; Năng lượng vẫn rút theo S nếu x < 0,30
//   (§17.1 không xếp khoảng này vào "vận động"; test vector §17.3 rút −3,2/giờ suốt 5 giờ sau buổi chạy).
// - `charged`, `drained` cộng ΔE thực sau khi chặn 5–100, nên E cuối = E đầu + charged − drained (trừ lần
//   đặt lại, không tính là nạp hay rút).
import {
  ENERGY_CALIBRATION_DAYS,
  energyBandOf,
  stressBandOf,
  type EnergyCalibration,
  type EnergyDay,
  type IntradaySeries,
} from "@kinetiq/contracts";
import { ALGO_VERSION, ENERGY, STRESS } from "../params/v1.js";
import { gapsOf, vnMidnightMs, type StressStep, type TimeInterval } from "../stress/stress.js";
import type { LocalDate } from "../types.js";

const MIN_MS = 60_000;
const DT_HOURS = STRESS.stepMinutes / 60;

/** Số dư mang sang ngày sau. */
export interface EnergyCarry {
  /** E cuối ngày trước, 5–100. */
  level: number;
  /** Số phút không có mẫu nhịp tim liên tục tính tới cuối ngày trước. */
  gapMin: number;
  /** Số ngày đã xong kể từ lúc khởi tạo hoặc lần đặt lại gần nhất. */
  daysCollected: number;
}

export interface EnergySeriesInput {
  /** Chuỗi `stressSeries` của khoảng tính ngày D (đầu giấc ngủ chính tới giờ đi ngủ). */
  steps: readonly StressStep[];
  /** Hồi phục của ngày sinh lý chứa giấc ngủ (ngày D), 0–100; `null` khi chưa có hoặc giấc ngủ không hợp lệ. */
  recovery: number | null;
  /** Nhu cầu ngủ của đêm kết thúc sáng D, phút (Spec §5.1). */
  sleepNeedMin: number;
}

/** Luật đã áp cho bước. */
export type EnergyRule = "sleep" | "nap" | "rest" | "stress" | "activity" | "missing";

export interface EnergyStep {
  at: Date;
  minute: number;
  state: StressStep["state"];
  rule: EnergyRule;
  /** ΔE thực sau khi chặn 5–100. */
  delta: number;
  /** E ở cuối bước. */
  level: number;
  /** ΔE ước tính vì không có mẫu nhịp tim. */
  estimated: boolean;
}

export interface EnergySeriesResult {
  steps: EnergyStep[];
  /** E đầu khoảng tính (sau khởi tạo hoặc số dư ngày trước). */
  startLevel: number;
  /** Lần đặt lại cuối trong ngày (thiếu mẫu quá 24 giờ); `null` khi không đặt lại. */
  resetAt: Date | null;
  calibration: EnergyCalibration;
  /** Số dư cho ngày sau; chỉ dùng khi khoảng tính đã tới giờ đi ngủ. */
  carry: EnergyCarry;
  /** nạp_ngủ đã dùng, điểm/giờ. */
  sleepChargePerHour: number;
}

const clamp = (v: number): number => Math.min(ENERGY.ceiling, Math.max(ENERGY.floor, v));

function checkCarry(c: EnergyCarry): void {
  if (!Number.isFinite(c.level) || c.level < ENERGY.floor || c.level > ENERGY.ceiling) {
    throw new RangeError(`Số dư Năng lượng phải trong ${ENERGY.floor}–${ENERGY.ceiling}, nhận ${c.level}.`);
  }
  if (!Number.isFinite(c.gapMin) || c.gapMin < 0) throw new RangeError(`Phút thiếu mẫu phải không âm, nhận ${c.gapMin}.`);
  if (!Number.isInteger(c.daysCollected) || c.daysCollected < 0) {
    throw new RangeError(`Số ngày hiệu chỉnh phải là số nguyên không âm, nhận ${c.daysCollected}.`);
  }
}

/** nạp_ngủ = (80 / nhu cầu ngủ giờ) × (0,5 + 0,5 × R/100), điểm/giờ. */
export function sleepChargePerHour(sleepNeedMin: number, recovery: number | null): number {
  if (!Number.isFinite(sleepNeedMin) || !(sleepNeedMin > 0)) {
    throw new RangeError(`Nhu cầu ngủ phải là số phút dương, nhận ${sleepNeedMin}.`);
  }
  if (recovery !== null && (!Number.isFinite(recovery) || recovery < 0 || recovery > 100)) {
    throw new RangeError(`Hồi phục phải trong 0–100, nhận ${recovery}.`);
  }
  const r = recovery ?? ENERGY.defaultRecovery;
  const base = ENERGY.sleepChargeRecoveryBase;
  return (ENERGY.sleepChargeForFullNeed / (sleepNeedMin / 60)) * (base + (1 - base) * (r / 100));
}

/** Bước thức có S dùng được cho Năng lượng: có mẫu, ngoài hoạt động, x < 0,30. */
const hasStress = (s: StressStep): boolean => s.state === "awake" && s.score !== null && !s.inActivity;

/** Đánh dấu bước thuộc chuỗi nghỉ (S ở dải Nghỉ) liên tục từ 20 phút trở lên. */
function restMask(steps: readonly StressStep[]): boolean[] {
  const mask = steps.map(() => false);
  const minSteps = ENERGY.restMinMinutes / STRESS.stepMinutes;
  let runStart = -1;
  for (let i = 0; i <= steps.length; i += 1) {
    const s = steps[i];
    const resting = s !== undefined && hasStress(s) && stressBandOf(s.score!) === "rest";
    if (resting && runStart < 0) runStart = i;
    if (!resting && runStart >= 0) {
      if (i - runStart >= minSteps) for (let k = runStart; k < i; k += 1) mask[k] = true;
      runStart = -1;
    }
  }
  return mask;
}

/**
 * Chuỗi E(t) bước 2 phút của ngày D (Spec §17.1). `start` là số dư của ngày trước (`carry` của lần gọi
 * trước); `null` ở ngày đầu tiên có dữ liệu thì E = 50. Gọi tuần tự từng ngày, kể cả ngày không có mẫu,
 * để khoảng thiếu dữ liệu nối qua ngày được đếm đúng. Ném `RangeError` khi đầu vào sai.
 */
export function energySeries(input: EnergySeriesInput, start: EnergyCarry | null): EnergySeriesResult {
  if (start) checkCarry(start);
  const charge = sleepChargePerHour(input.sleepNeedMin, input.recovery);
  const rest = restMask(input.steps);

  let level = start?.level ?? ENERGY.initial;
  let gapMin = start?.gapMin ?? 0;
  let days = start?.daysCollected ?? 0;
  let resetAt: Date | null = null;
  const steps: EnergyStep[] = [];

  for (let i = 0; i < input.steps.length; i += 1) {
    const s = input.steps[i]!;
    if (s.hr !== null) {
      if (gapMin > ENERGY.resetGapMinutes) {
        level = ENERGY.initial;
        days = 0;
        resetAt = s.at;
      }
      gapMin = 0;
    } else {
      gapMin += STRESS.stepMinutes;
    }

    let rule: EnergyRule;
    let perHour: number;
    if (s.state === "sleep") {
      rule = "sleep";
      perHour = charge;
    } else if (s.state === "nap") {
      rule = "nap";
      perHour = ENERGY.napFactor * charge;
    } else if (s.hr === null) {
      rule = "missing";
      perHour = -ENERGY.drainBasePerHour;
    } else if (s.inActivity || s.x! >= STRESS.activityMinReserve) {
      rule = "activity";
      perHour = -(ENERGY.drainBasePerHour + ENERGY.drainActivityPerHour * s.x!);
    } else if (rest[i]) {
      rule = "rest";
      perHour = ENERGY.restChargePerHour;
    } else {
      rule = "stress";
      perHour = -(ENERGY.drainBasePerHour + ENERGY.drainStressPerHour * (s.score! / 100));
    }

    const next = clamp(level + perHour * DT_HOURS);
    steps.push({ at: s.at, minute: s.minute, state: s.state, rule, delta: next - level, level: next, estimated: rule === "missing" });
    level = next;
  }

  const startLevel = start?.level ?? ENERGY.initial;
  return {
    steps,
    startLevel,
    resetAt,
    calibration: {
      stage: days >= ENERGY_CALIBRATION_DAYS ? "ready" : "calibrating",
      daysCollected: days,
      daysRequired: ENERGY_CALIBRATION_DAYS,
    },
    carry: { level, gapMin, daysCollected: days + 1 },
    sleepChargePerHour: charge,
  };
}

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/**
 * Năng lượng của ngày sinh lý D (Spec §17.2), đúng dạng `EnergyDay` của `@kinetiq/contracts`.
 * `atWake` là E tại `mainSleep.end`; `atBed` là E cuối khoảng tính khi `closed` (đã tới giờ đi ngủ);
 * `min` là E nhỏ nhất ở cuối các bước thức; `series` lấy E mỗi 10 phút.
 */
export function energyDay(args: {
  date: LocalDate;
  series: EnergySeriesResult;
  /** Giấc ngủ chính của ngày D (kết thúc sáng D); `null` khi không có. */
  mainSleep: TimeInterval | null;
  /** Khoảng tính đã tới giờ đi ngủ đêm D. */
  closed: boolean;
  /** Lần đồng bộ gần nhất. */
  updatedAt: Date;
}): EnergyDay {
  const { date, series, mainSleep, closed, updatedAt } = args;
  vnMidnightMs(date);
  if (!Number.isFinite(updatedAt.getTime())) throw new RangeError("updatedAt phải là thời điểm hợp lệ.");
  const steps = series.steps;
  const stepMs = STRESS.stepMinutes * MIN_MS;
  const last = steps[steps.length - 1];

  let atWake: number | null = null;
  if (mainSleep && last && last.at.getTime() + stepMs >= mainSleep.end.getTime()) {
    const wakeMs = mainSleep.end.getTime();
    for (const s of steps) {
      if (s.at.getTime() >= wakeMs) break;
      atWake = s.level;
    }
  }

  let min: number | null = null;
  let charged = 0;
  let drained = 0;
  for (const s of steps) {
    if (s.state === "awake" && (min === null || s.level < min)) min = s.level;
    if (s.delta > 0) charged += s.delta;
    else drained -= s.delta;
  }

  const points: IntradaySeries = [];
  const every = ENERGY.seriesEveryMinutes;
  if (steps[0] && mod(steps[0].minute, every) === 0) points.push([steps[0].minute, series.startLevel]);
  for (const s of steps) {
    const end = s.minute + STRESS.stepMinutes;
    if (mod(end, every) === 0) points.push([end, s.level]);
  }

  const current = last ? last.level : null;
  return {
    date,
    algoVersion: ALGO_VERSION,
    atWake,
    atBed: closed && last ? last.level : null,
    min,
    current,
    charged: last ? charged : null,
    drained: last ? drained : null,
    band: current === null ? null : energyBandOf(current),
    calibration: series.calibration,
    series: points,
    gaps: gapsOf(steps, (s) => (s.estimated ? "unmeasured" : null)),
    updatedAt: updatedAt.toISOString(),
  };
}
