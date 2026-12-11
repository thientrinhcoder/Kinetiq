// Điểm Hồi phục (Spec §4):
//   z_hrv   = clamp((ln HRV − μ) / σ, ±3)                      w 0,50
//   z_rhr   = −clamp((rhr − μ) / σ, ±3)                        w 0,25
//   z_sleep = clamp((SP − 85) / 15, ±3)                        w 0,15
//   z_rr    = −max(0, clamp((resp − μ) / σ, ±3) − 1)           w 0,10
//   Z = Σ wᵢ·zᵢ / Σ wᵢ (chỉ thành phần hợp lệ)   Recovery = clamp(100·Φ(k·Z + c), 1, 99)
// Sau công thức áp trần an toàn (§4.3): nhật ký "ốm/mệt" → 50, ≥ 2 dấu hiệu sắp ốm (§9) → 40.
// Nhiệt độ da không có trong gói Personal nên v1 không xét dấu hiệu `temp_high` và trần 50 theo nhiệt độ.
// Dải màu (§4.4) xếp trên số đã làm tròn hiển thị (§2.5). Hàm thuần, không I/O, không biết thiết bị nguồn.
import { zScore } from "./baseline.js";
import { normalCdf } from "./normal-cdf.js";
import { ALERTS, BASELINE, RECOVERY } from "./params/v1.js";
import type { BaselineStats, CalibrationStage, RecoveryResult, ScoreComponent, ScoreFlag } from "./types.js";
import type { DayValidationResult } from "./validate.js";

/** Nền 28 ngày của ba chỉ số Hồi phục; HRV ở dạng ln(ms) như `BASELINE.sigmaFloor.lnHrv`. */
export interface RecoveryBaselines {
  lnHrv: BaselineStats;
  restingHr: BaselineStats;
  respiration: BaselineStats;
}

export interface RecoveryInput {
  /** Kết quả `validateDay` của ngày D (giá trị đã lọc theo §3.1 và cờ). */
  day: Pick<DayValidationResult, "mainSleepValid" | "hrvNightMs" | "restingHrBpm" | "respirationBrpm" | "flags">;
  baselines: RecoveryBaselines;
  /** Giấc ngủ % của đêm qua (§5), số thực; `null` thì bỏ thành phần giấc ngủ. */
  sleepPct: number | null;
  /** Nhật ký hôm nay đánh dấu "ốm/mệt"; chưa có bảng nhật ký nên mặc định `false`. */
  journalSick?: boolean;
}

/** Mã dấu hiệu sắp ốm của một ngày (§9), dùng cho trần 40. */
export type IllnessSign = "hrv_low" | "rhr_high" | "resp_high";

/** Cờ từ `validateDay` có nghĩa với Hồi phục; cờ Strain (độ phủ đeo) không chép sang. */
const CARRIED_FLAGS: readonly ScoreFlag[] = [
  "missing_hrv",
  "main_sleep_too_short",
  "rhr_component_skipped",
  "respiration_component_skipped",
];

const STAGE_RANK: Record<CalibrationStage, number> = { learning: 0, provisional: 1, full: 2 };

/** Nền đủ để tính z: có μ, σ và không còn ở giai đoạn học (n ≥ 7). */
const usable = (s: BaselineStats): boolean => s.stage !== "learning" && s.mu !== null && s.sigma !== null;

/**
 * Dấu hiệu sắp ốm của ngày D theo §9, xét trên chính số đo hôm đó (không cần đủ chuỗi ngày):
 * `z_hrv ≤ −1,0`; `rhr ≥ μ + max(2σ, 5)`; `resp ≥ μ + 1,5`. Bỏ qua chỉ số thiếu số đo hoặc nền chưa dùng được.
 */
export function illnessSignsForDay(
  day: Pick<DayValidationResult, "hrvNightMs" | "restingHrBpm" | "respirationBrpm">,
  baselines: RecoveryBaselines,
): IllnessSign[] {
  const signs: IllnessSign[] = [];
  const { lnHrv, restingHr, respiration } = baselines;
  if (day.hrvNightMs !== null && usable(lnHrv)) {
    const z = zScore(Math.log(day.hrvNightMs), lnHrv)!;
    if (z <= ALERTS.hrvLowStreak.zMax) signs.push("hrv_low");
  }
  if (day.restingHrBpm !== null && usable(restingHr)) {
    const delta = Math.max(ALERTS.rhrHighStreak.sigmaMultiplier * restingHr.sigma!, ALERTS.rhrHighStreak.minDeltaBpm);
    if (day.restingHrBpm >= restingHr.mu! + delta) signs.push("rhr_high");
  }
  if (day.respirationBrpm !== null && usable(respiration)) {
    if (day.respirationBrpm >= respiration.mu! + ALERTS.respHigh.deltaBrpm) signs.push("resp_high");
  }
  return signs;
}

/** Dải màu xếp trên số đã làm tròn hiển thị (§2.5, §4.4). */
export function recoveryBand(value: number): "green" | "yellow" | "red" {
  const shown = Math.round(value);
  if (shown >= RECOVERY.bands.greenMin) return "green";
  if (shown >= RECOVERY.bands.yellowMin) return "yellow";
  return "red";
}

interface Part {
  component: ScoreComponent;
  /** Thành phần có z hợp lệ và vào Z tổng. */
  used: boolean;
  stage: CalibrationStage | null;
}

function part(
  key: string,
  unit: ScoreComponent["unit"],
  value: number | null,
  baseline: number | null,
  z: number | null,
  weight: number,
  stage: CalibrationStage | null,
): Part {
  const used = z !== null;
  return {
    component: { key, value, unit, baseline, z, weight: used ? weight : null, contribution: null },
    used,
    stage,
  };
}

/**
 * Điểm Hồi phục ngày D. `value` là số thực 1–99 (đã áp trần), `null` khi không có giấc ngủ chính hợp lệ,
 * thiếu HRV hoặc nền HRV còn ở giai đoạn học (n < 7). Ném `RangeError` khi `sleepPct` không phải số hữu
 * hạn không âm.
 */
export function computeRecovery(input: RecoveryInput): RecoveryResult {
  const { day, baselines, sleepPct } = input;
  if (sleepPct !== null && !(Number.isFinite(sleepPct) && sleepPct >= 0)) {
    throw new RangeError(`Giấc ngủ % phải là số hữu hạn không âm, nhận ${sleepPct}.`);
  }
  const flags = new Set<ScoreFlag>(day.flags.filter((f) => CARRIED_FLAGS.includes(f)));
  // Không có giấc ngủ chính nào (khác với có nhưng dưới 180 phút): "Chưa có giấc ngủ chính đêm qua".
  if (!day.mainSleepValid && !flags.has("main_sleep_too_short")) flags.add("no_main_sleep");

  const { lnHrv, restingHr, respiration } = baselines;
  const w = RECOVERY.weights;

  const hrvZ = day.hrvNightMs !== null && usable(lnHrv) ? zScore(Math.log(day.hrvNightMs), lnHrv) : null;
  const hrv = part("hrv", "ms", day.hrvNightMs, lnHrv.mu === null ? null : Math.exp(lnHrv.mu), hrvZ, w.hrv, lnHrv.stage);

  let rhrZ: number | null = null;
  if (day.restingHrBpm !== null && usable(restingHr)) rhrZ = -zScore(day.restingHrBpm, restingHr)! || 0;
  const rhr = part("resting_hr", "bpm", day.restingHrBpm, restingHr.mu, rhrZ, w.restingHr, restingHr.stage);
  if (!rhr.used) flags.add("rhr_component_skipped");

  let sleepZ: number | null = null;
  if (sleepPct !== null) {
    const raw = (sleepPct - RECOVERY.sleepZ.center) / RECOVERY.sleepZ.scale;
    sleepZ = Math.min(BASELINE.zClamp, Math.max(-BASELINE.zClamp, raw));
  }
  const sleep = part("sleep", "pct", sleepPct, null, sleepZ, w.sleep, null);

  let rrZ: number | null = null;
  if (day.respirationBrpm !== null && usable(respiration)) {
    const excess = Math.max(0, zScore(day.respirationBrpm, respiration)! - RECOVERY.respirationPenaltyFromSigma);
    rrZ = excess === 0 ? 0 : -excess;
  }
  const rr = part("respiration", "brpm", day.respirationBrpm, respiration.mu, rrZ, w.respiration, respiration.stage);
  if (!rr.used) flags.add("respiration_component_skipped");

  const parts = [hrv, rhr, sleep, rr];
  const components = parts.map((p) => p.component);
  const stage = lnHrv.stage;

  if (!day.mainSleepValid || !hrv.used) {
    if (day.hrvNightMs === null) flags.add("missing_hrv");
    return { value: null, band: null, stage, z: null, cap: null, components, flags: [...flags] };
  }

  const used = parts.filter((p) => p.used);
  const weightSum = used.reduce((s, p) => s + p.component.weight!, 0);
  for (const p of used) p.component.contribution = (p.component.weight! * p.component.z!) / weightSum;
  const z = used.reduce((s, p) => s + p.component.contribution!, 0);

  // Giai đoạn của điểm: nền non nhất trong các thành phần đã dùng (HRV luôn có mặt).
  const scoreStage = used.reduce<CalibrationStage>(
    (min, p) => (p.stage !== null && STAGE_RANK[p.stage] < STAGE_RANK[min] ? p.stage : min),
    stage,
  );
  if (scoreStage === "provisional") flags.add("provisional");

  const raw = 100 * normalCdf(RECOVERY.k * z + RECOVERY.c);
  let value = Math.min(RECOVERY.clamp.max, Math.max(RECOVERY.clamp.min, raw));

  // Trần an toàn: ghi trần thấp nhất đang hiệu lực và cờ của mọi điều kiện thoả, kể cả khi điểm đã thấp hơn trần.
  let cap: number | null = null;
  if (input.journalSick === true) {
    cap = RECOVERY.caps.journalSick;
    flags.add("cap_journal_sick");
  }
  if (illnessSignsForDay(day, baselines).length >= ALERTS.illnessSigns.minSigns) {
    cap = Math.min(cap ?? Infinity, RECOVERY.caps.illnessSigns);
    flags.add("cap_illness_signs");
  }
  if (cap !== null) value = Math.min(value, cap);

  return { value, band: recoveryBand(value), stage: scoreStage, z, cap, components, flags: [...flags] };
}
