import type { ScoreComponent, ScoreDay, ScoreFlag } from "@kinetiq/contracts";
import { EMPTY_VALUE, formatDelta, formatDuration, formatNumber, formatPercent, MINUS_SIGN } from "@/lib/format";

/*
 * Lời giải thích "Vì sao" của màn giải thích điểm: đổi thành phần, cờ, trần an toàn và tải luyện tập
 * thành câu tiếng Việt. Hàm thuần, không phụ thuộc React. Định dạng theo Spec §2.5.
 */

type Unit = ScoreComponent["unit"];

/** Tên thành phần theo `key` của `components`; khoá lạ hiện nguyên khoá. */
export const COMPONENT_LABELS: Record<string, string> = {
  hrv: "HRV đêm qua",
  resting_hr: "Nhịp tim nghỉ",
  sleep: "Giấc ngủ đêm qua",
  respiration: "Nhịp thở khi ngủ",
  asleep: "Ngủ thực",
  need: "Nhu cầu ngủ",
  trimp: "Tải tim mạch cả ngày (TRIMP)",
  need_base: "Nhu cầu ngủ nền",
  need_strain_bonus: "Cộng thêm do Strain hôm qua",
  need_debt: "Trả nợ ngủ",
  need_nap_deduction: "Trừ giấc ngủ ngắn ban ngày",
  efficiency: "Hiệu quả ngủ",
  consistency: "Độ đều giờ ngủ",
  restorative: "Ngủ sâu và REM",
  sleep_debt: "Nợ ngủ",
  hr_max: "Nhịp tim tối đa",
  hr_rest: "Nhịp tim nghỉ nền",
  wear_coverage: "Thời gian đeo có nhịp tim",
  muscular_load: "Tải cơ bắp",
};

const UNIT_LABELS: Record<Unit, string> = {
  ms: "ms",
  bpm: "nhịp/phút",
  brpm: "nhịp thở/phút",
  pct: "%",
  min: "",
  trimp: "",
  kg: "kg",
  ratio: "",
};

/** Nhịp thở một chữ số thập phân (`14,5`), còn lại số nguyên. */
const UNIT_FRACTION_DIGITS: Record<Unit, number> = {
  ms: 0,
  bpm: 0,
  brpm: 1,
  pct: 0,
  min: 0,
  trimp: 0,
  kg: 0,
  ratio: 2,
};

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** Giá trị kèm đơn vị: `61 ms`, `92%`, `14,5 nhịp thở/phút`, `7g12p`. */
export function formatComponentValue(value: number | null, unit: Unit): string {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  if (unit === "min") return formatDuration(value);
  const text = formatNumber(value, { fractionDigits: UNIT_FRACTION_DIGITS[unit] });
  const label = UNIT_LABELS[unit];
  if (!label) return text;
  return unit === "pct" ? `${text}%` : `${text} ${label}`;
}

/** So với nền: `cao hơn nền 3 ms`, `thấp hơn nền 0,1 nhịp thở/phút`, `bằng nền`; thiếu nền → `null`. */
export function describeBaselineDelta(value: number | null, baseline: number | null, unit: Unit): string | null {
  if (!isFiniteNumber(value) || !isFiniteNumber(baseline)) return null;
  const digits = UNIT_FRACTION_DIGITS[unit];
  const factor = 10 ** digits;
  const delta = Math.round(Math.abs(value - baseline) * factor) / factor;
  if (delta === 0) return "bằng nền";
  const amount = formatComponentValue(delta, unit);
  return `${value > baseline ? "cao hơn" : "thấp hơn"} nền ${amount}`;
}

export type ComponentEffect = "up_strong" | "up" | "neutral" | "down" | "down_strong";

/** Dưới mức này coi như không đổi điểm; từ mức "mạnh" trở lên (HRV lệch nền từ 1σ) thêm chữ "nhiều". */
const NEUTRAL_CONTRIBUTION = 0.05;
const STRONG_CONTRIBUTION = 0.5;

export const COMPONENT_EFFECT_LABELS: Record<ComponentEffect, string> = {
  up_strong: "Kéo điểm lên nhiều",
  up: "Kéo điểm lên",
  neutral: "Gần như không đổi điểm",
  down: "Kéo điểm xuống",
  down_strong: "Kéo điểm xuống nhiều",
};

/** Chiều tác động của một đóng góp `wᵢ·zᵢ`; không có đóng góp → `null`. */
export function componentEffect(contribution: number | null): ComponentEffect | null {
  if (!isFiniteNumber(contribution)) return null;
  const size = Math.abs(contribution);
  if (size < NEUTRAL_CONTRIBUTION) return "neutral";
  if (contribution > 0) return size >= STRONG_CONTRIBUTION ? "up_strong" : "up";
  return size >= STRONG_CONTRIBUTION ? "down_strong" : "down";
}

export interface ComponentExplanation {
  key: string;
  /** Câu chính: "HRV đêm qua 61 ms, cao hơn nền 3 ms". */
  sentence: string;
  effect: ComponentEffect | null;
  /** "Kéo điểm lên"; `null` khi thành phần không cộng vào điểm. */
  effectLabel: string | null;
  /** "Trọng số 50%". */
  weight: string | null;
  /** "+0,25". */
  contribution: string | null;
}

/** Câu "Vì sao" của một thành phần điểm. */
export function explainComponent(component: ScoreComponent): ComponentExplanation {
  const label = COMPONENT_LABELS[component.key] ?? component.key;
  const effect = componentEffect(component.contribution);
  let sentence: string;
  if (!isFiniteNumber(component.value)) {
    sentence = `${label}: không có số đo hợp lệ, không tính vào điểm`;
  } else {
    const compare = describeBaselineDelta(component.value, component.baseline, component.unit);
    const value = formatComponentValue(component.value, component.unit);
    sentence = compare ? `${label} ${value}, ${compare}` : `${label} ${value}`;
  }
  return {
    key: component.key,
    sentence,
    effect,
    effectLabel: effect ? COMPONENT_EFFECT_LABELS[effect] : null,
    weight: isFiniteNumber(component.weight) ? `Trọng số ${formatPercent(component.weight * 100)}` : null,
    contribution: isFiniteNumber(component.contribution)
      ? formatDelta(component.contribution, undefined, { fractionDigits: 2 })
      : null,
  };
}

/** Lời của mọi cờ chất lượng và trần an toàn. */
export const SCORE_FLAG_LABELS: Record<ScoreFlag, string> = {
  missing_hrv: "Thiếu HRV đêm qua, không tính Hồi phục",
  main_sleep_too_short: "Giấc ngủ chính dưới 3 giờ, không tính Hồi phục",
  low_wear_coverage: "Thiếu dữ liệu đeo: nhịp tim phủ dưới 60% giờ thức",
  activities_only: "Chỉ tính buổi tập, không có nhịp tim cả ngày",
  provisional: "Tạm tính: nền cá nhân chưa đủ 14 ngày",
  cap_illness_signs: "Có từ 2 dấu hiệu sắp ốm",
  cap_journal_sick: "Nhật ký hôm nay ghi ốm hoặc mệt",
  cap_skin_temp: "Nhiệt độ da cao hơn nền từ 1 °C",
  rhr_component_skipped: "Thiếu nhịp tim nghỉ hoặc ngoài khoảng 30–110, không tính thành phần này",
  respiration_component_skipped: "Thiếu nhịp thở khi ngủ hoặc ngoài khoảng 8–30, không tính thành phần này",
  default_profile_used: "Chưa có hồ sơ, đang dùng tuổi và nhu cầu ngủ mặc định",
  no_main_sleep: "Chưa có giấc ngủ chính đêm qua",
  device_changed: "Đã đổi thiết bị, Kinetiq học lại nền cá nhân từ ngày này",
  strain_not_computable: "Chưa có nhịp tim tối đa hoặc nhịp nghỉ nền, chưa tính được Strain",
  bodyweight_sets_skipped: "Chưa có cân nặng, chưa tính các bài không tạ vào tải cơ bắp",
};

/** Cờ gây ra trần an toàn (Spec §4.3); hiện ở phần trần, không lặp ở danh sách cờ. */
export const CAP_FLAGS = ["cap_illness_signs", "cap_journal_sick", "cap_skin_temp"] as const satisfies readonly ScoreFlag[];

const CAP_REASONS: Record<(typeof CAP_FLAGS)[number], string> = {
  cap_illness_signs: "có từ 2 dấu hiệu sắp ốm",
  cap_journal_sick: "nhật ký hôm nay ghi ốm hoặc mệt",
  cap_skin_temp: "nhiệt độ da cao hơn nền từ 1 °C",
};

function isCapFlag(flag: ScoreFlag): flag is (typeof CAP_FLAGS)[number] {
  return (CAP_FLAGS as readonly ScoreFlag[]).includes(flag);
}

/** Cờ chất lượng bằng lời, bỏ trùng và bỏ cờ trần an toàn (đã nói ở phần trần). */
export function describeQualityFlags(flags: readonly ScoreFlag[]): string[] {
  return [...new Set(flags)].filter((flag) => !isCapFlag(flag)).map((flag) => SCORE_FLAG_LABELS[flag]);
}

/** "Đã giới hạn Hồi phục ở 40% vì có từ 2 dấu hiệu sắp ốm"; chưa áp trần → `null`. */
export function describeRecoveryCap(recovery: Pick<ScoreDay["recovery"], "cap" | "flags">): string | null {
  if (!isFiniteNumber(recovery.cap)) return null;
  const reasons = [...new Set(recovery.flags)].filter(isCapFlag).map((flag) => CAP_REASONS[flag]);
  const head = `Đã giới hạn Hồi phục ở ${formatPercent(recovery.cap)}`;
  return reasons.length > 0 ? `${head} vì ${reasons.join(", ")}` : head;
}

/** "Không quá 8,0 vì có từ 2 dấu hiệu sắp ốm"; chưa có trần → `null`. */
export function describeStrainTargetCap(day: Pick<ScoreDay, "recovery" | "strain">): string | null {
  const cap = day.strain.target?.cap;
  if (!isFiniteNumber(cap)) return null;
  const reasons = [...new Set(day.recovery.flags)].filter(isCapFlag).map((flag) => CAP_REASONS[flag]);
  if (reasons.length === 0 && day.recovery.band === "red") reasons.push("Hồi phục ở dải đỏ");
  const head = `Không quá ${formatNumber(cap, { fractionDigits: 1 })}`;
  return reasons.length > 0 ? `${head} vì ${reasons.join(", ")}` : head;
}

type LoadBand = NonNullable<ScoreDay["strain"]["load"]>["band"];

/** Nhãn tải 7/28 ngày (Spec §7). */
export const LOAD_BAND_LABELS: Record<LoadBand, string> = {
  decreasing: "Tải đang giảm",
  optimal: "Tối ưu",
  high: "Cao",
  too_fast: "Tăng quá nhanh",
};

/** "Tải 7 ngày thấp hơn 28 ngày 18%"; chênh làm tròn về 0 → "Tải 7 ngày bằng 28 ngày". */
export function describeLoadDiff(diffPct: number): string {
  if (!isFiniteNumber(diffPct)) return EMPTY_VALUE;
  const size = Math.round(Math.abs(diffPct));
  if (size === 0) return "Tải 7 ngày bằng 28 ngày";
  return `Tải 7 ngày ${diffPct > 0 ? "cao hơn" : "thấp hơn"} 28 ngày ${formatPercent(size)}`;
}

export interface NeedPart {
  label: string;
  value: string;
}

type SleepNeed = ScoreDay["sleep"]["need"];

function signed(minutes: number, sign: string): string {
  const text = formatDuration(minutes);
  return Math.round(minutes) === 0 ? text : `${sign}${text}`;
}

/** Bốn phần của nhu cầu ngủ (Spec §5.1): `7g30p`, `+17p`, `+34p`, `−20p`. */
export function describeSleepNeed(need: SleepNeed): NeedPart[] {
  return [
    { label: "Nền theo tuổi", value: formatDuration(need.baseMin) },
    { label: "Bù Strain hôm qua", value: signed(need.strainBonusMin, "+") },
    { label: "Bù nợ ngủ", value: signed(need.debtMin, "+") },
    { label: "Trừ ngủ trưa", value: signed(need.napDeductionMin, MINUS_SIGN) },
  ];
}

/** Nhãn loại buổi tập theo `activityType.typeKey` của Garmin; loại lạ → "Buổi tập". */
const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  running: "Chạy bộ",
  trail_running: "Chạy địa hình",
  treadmill_running: "Chạy máy",
  cycling: "Đạp xe",
  indoor_cycling: "Đạp xe trong nhà",
  walking: "Đi bộ",
  hiking: "Leo núi",
  swimming: "Bơi",
  lap_swimming: "Bơi hồ",
  strength_training: "Tập sức mạnh",
  yoga: "Yoga",
};

export function activityTypeLabel(type: string): string {
  return ACTIVITY_TYPE_LABELS[type] ?? "Buổi tập";
}
