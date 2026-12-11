// Kiểm tra hợp lệ đầu vào một ngày sinh lý (Spec §3.1, ca biên §3.2.1):
//
// | Trường            | Hợp lệ khi                               | Không hợp lệ thì                           |
// | Giấc ngủ chính    | asleep_min ≥ 180                         | Không tính Hồi phục; Giấc ngủ vẫn tính     |
// | hrv.night_ms      | 10–250 và giấc ngủ chính hợp lệ          | Không tính Hồi phục, "Thiếu HRV đêm qua"   |
// | rhr.bpm           | 30–110                                   | Bỏ thành phần nhịp nghỉ                    |
// | resp.sleep_brpm   | 8–30                                     | Bỏ thành phần nhịp thở                     |
// | hr.samples        | 30–230                                   | Bỏ mẫu                                     |
// | Độ phủ đeo        | mẫu nhịp tim phủ ≥ 60% giờ thức          | Strain vẫn tính, "Thiếu dữ liệu đeo"       |
//
// Giấc ngủ chính của ngày D là bản `sleeps` Garmin chọn có `sleep_date = D` (quyết định chủ dự án
// 11/12/2026), không lọc theo khung giờ kết thúc. Hàm thuần: trả giá trị đã lọc, cờ và giá trị được
// vào nền 28 ngày của hôm đó.
import { STRAIN, VALIDITY } from "./params/v1.js";
import type { HrSample, ScoreFlag } from "./types.js";

export interface DayValidationInput {
  /** Giấc ngủ chính của ngày (bản `sleeps` có `sleep_date = D`); `null` khi không có. */
  mainSleep: { asleepMin: number } | null;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  respirationBrpm: number | null;
  /** Mẫu nhịp tim của cửa sổ Strain (đã gộp thiết bị); mẫu ngoài 30–230 bị bỏ. */
  hrSamples?: readonly HrSample[];
  /** Giờ thức `[dậy D, ngủ đêm D)` để tính độ phủ đeo; bỏ trống thì không xét độ phủ. */
  awakeWindow?: { start: Date; end: Date } | null;
  /** Ngày người dùng đánh dấu ốm: dữ liệu vẫn hiển thị nhưng không vào nền. */
  sick?: boolean;
}

/** Giá trị của hôm nay được vào nền 28 ngày; `null` là bị loại (`excluded`). */
export interface BaselineEligibleValues {
  /** ln(HRV đêm, ms). */
  lnHrv: number | null;
  restingHr: number | null;
  respiration: number | null;
}

export interface DayValidationResult {
  /** Có giấc ngủ chính và `asleep_min ≥ 180`. */
  mainSleepValid: boolean;
  /** Đủ điều kiện hợp lệ để tính Hồi phục (giấc ngủ chính hợp lệ và có HRV hợp lệ). */
  recoveryComputable: boolean;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  respirationBrpm: number | null;
  /** Mẫu 30–230, sắp theo thời điểm tăng dần. */
  hrSamples: HrSample[];
  droppedHrSamples: number;
  /** Tỷ lệ giờ thức có mẫu (Δt tới mẫu kế, tối đa 5 phút); `null` khi không xét. */
  wearCoverage: number | null;
  baseline: BaselineEligibleValues;
  flags: ScoreFlag[];
}

const inRange = (v: number | null, r: { min: number; max: number }): v is number =>
  v !== null && Number.isFinite(v) && v >= r.min && v <= r.max;

const MAX_GAP_MS = STRAIN.maxSampleGapMinutes * 60_000;

/**
 * Tỷ lệ `[start, end)` có mẫu nhịp tim: mỗi mẫu trong cửa sổ phủ tới mẫu kế, tối đa 5 phút, không quá
 * `end`; mẫu cuối không phủ thêm (cùng quy ước Δt của Spec §6.2). `null` khi cửa sổ rỗng.
 */
export function wearCoverage(samples: readonly HrSample[], window: { start: Date; end: Date }): number | null {
  const start = window.start.getTime();
  const end = window.end.getTime();
  if (!(end > start)) return null;
  const ts = samples
    .map((s) => s.ts.getTime())
    .filter((t) => t >= start && t < end)
    .sort((a, b) => a - b);
  let covered = 0;
  for (let i = 0; i + 1 < ts.length; i += 1) covered += Math.min(ts[i + 1]! - ts[i]!, MAX_GAP_MS);
  return Math.min(1, covered / (end - start));
}

export function validateDay(input: DayValidationInput): DayValidationResult {
  const flags = new Set<ScoreFlag>();
  const mainSleepValid =
    input.mainSleep !== null &&
    Number.isFinite(input.mainSleep.asleepMin) &&
    input.mainSleep.asleepMin >= VALIDITY.mainSleepMinMinutes;
  if (input.mainSleep !== null && !mainSleepValid) flags.add("main_sleep_too_short");

  const hrvNightMs = mainSleepValid && inRange(input.hrvNightMs, VALIDITY.hrvMs) ? input.hrvNightMs : null;
  if (hrvNightMs === null) flags.add("missing_hrv");

  const restingHrBpm = inRange(input.restingHrBpm, VALIDITY.restingHrBpm) ? input.restingHrBpm : null;
  if (restingHrBpm === null) flags.add("rhr_component_skipped");

  const respirationBrpm = inRange(input.respirationBrpm, VALIDITY.respirationBrpm) ? input.respirationBrpm : null;
  if (respirationBrpm === null) flags.add("respiration_component_skipped");

  const all = input.hrSamples ?? [];
  const hrSamples = all
    .filter((s) => Number.isFinite(s.ts.getTime()) && inRange(s.bpm, VALIDITY.hrSampleBpm))
    .sort((a, b) => a.ts.getTime() - b.ts.getTime());

  const coverage = input.awakeWindow ? wearCoverage(hrSamples, input.awakeWindow) : null;
  if (coverage !== null && coverage < VALIDITY.wearCoverageMin) flags.add("low_wear_coverage");

  const sick = input.sick === true;
  return {
    mainSleepValid,
    recoveryComputable: mainSleepValid && hrvNightMs !== null,
    hrvNightMs,
    restingHrBpm,
    respirationBrpm,
    hrSamples,
    droppedHrSamples: all.length - hrSamples.length,
    wearCoverage: coverage,
    baseline: {
      lnHrv: !sick && hrvNightMs !== null ? Math.log(hrvNightMs) : null,
      // Nhịp nghỉ vào nền cả khi không có giấc ngủ chính (Spec §3.2.1), miễn là 30–110.
      restingHr: !sick ? restingHrBpm : null,
      // Nhịp thở đo trong giấc ngủ chính: giấc ngủ chính không hợp lệ thì không vào nền.
      respiration: !sick && mainSleepValid ? respirationBrpm : null,
    },
    flags: [...flags],
  };
}
