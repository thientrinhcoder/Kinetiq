// Buổi tập do AI soạn (Spec §10.8): giới hạn được phép của hồ sơ, và đổi lựa chọn của mô hình (môn, vùng, thời lượng) thành
// kê bài. Mô hình không bao giờ viết nhịp/phút: khoảng nhịp hay mức gắng sức tính từ vùng. Giới hạn lấy từ chính
// `applySafety`, nên buổi AI soạn chịu đúng lớp lọc của buổi do luật kê.
import { SEE_DOCTOR_ALERT_CODES, type DayAdvice, type TrainingPrescription } from "@kinetiq/contracts";
import {
  PRESCRIPTION,
  RPE_BY_ZONE,
  activityName,
  applySafety,
  hrZones,
  intensityFor,
  isStretch,
  sportLabel,
  strainCapOf,
  type HrZonesInput,
  type SafetyProfile,
  type SafetyResult,
} from "@kinetiq/scoring";

/** Môn mô hình được chọn: mã môn của nguồn, thêm giãn cơ. */
export const WORKOUT_SPORTS = [
  "running",
  "treadmill_running",
  "trail_running",
  "walking",
  "hiking",
  "cycling",
  "indoor_cycling",
  "swimming",
  "rowing",
  "indoor_rowing",
  "strength_training",
  "jump_rope",
  "boxing",
  "badminton",
  "tennis",
  "pickleball",
  "soccer",
  "basketball",
  "stretching",
] as const;
export type WorkoutSport = (typeof WORKOUT_SPORTS)[number];

const MIN_MINUTES = 5;
const MAX_MINUTES = 150;
/** Hồ sơ có trần Strain (tim mạch, huyết áp, thai kỳ): buổi không dài quá mức này. */
const CAPPED_MAX_MINUTES = 60;

/** Hồ sơ và vùng nhịp tim quyết định buổi nào được phép. */
export interface WorkoutLimits {
  profile: SafetyProfile;
  age: number | null;
  hrZones: HrZonesInput;
  /** Người dùng ghi "Ốm / mệt" trong nhật ký hôm nay; không sinh cảnh báo nào nên phải đi riêng. */
  sick: boolean;
  /** Strain hôm nay đã chạm trần của hồ sơ an toàn. */
  strainCapReached: boolean;
}

export interface WorkoutBounds {
  maxZone: number;
  maxMinutes: number;
  maxRpe: number;
  sports: WorkoutSport[];
  /** Hôm nay chỉ được nghỉ, đi bộ hay giãn cơ. */
  restLevel: boolean;
}

/** Lựa chọn của mô hình. */
export interface WorkoutChoice {
  sport: WorkoutSport;
  zone: number;
  minMinutes: number;
  maxMinutes: number;
}

const REST_ALERTS: readonly string[] = ["illness", "resp_high", "hrv_low_streak", "rhr_high_streak", ...SEE_DOCTOR_ALERT_CODES];
/** Nhật ký ghi ốm, hay số đo ở mức mà bản luật chỉ kê nghỉ (§10.2): AI cũng chỉ được cho nghỉ hoặc vận động rất nhẹ. */
export const isUnwellDay = (rules: Pick<DayAdvice, "alerts">, limits: Pick<WorkoutLimits, "sick">): boolean =>
  limits.sick || rules.alerts.some((a) => REST_ALERTS.includes(a.code));

/** Ghi chú an toàn của hồ sơ, cho mọi khung: bản luật của khung tối không mang ghi chú. */
export const profileNotes = (limits: WorkoutLimits): SafetyResult["applied"] =>
  applySafety(prescriptionOf({ sport: "walking", zone: 1, minMinutes: 10, maxMinutes: 10 }, limits), limits.profile, limits.age, limits.hrZones).applied;

function prescriptionOf({ sport, zone, minMinutes, maxMinutes }: WorkoutChoice, limits: WorkoutLimits): TrainingPrescription {
  const code = sport === "stretching" ? null : sport;
  const z = code === null ? 1 : zone;
  return {
    sport: code,
    label: activityName(code, z),
    durationMin: { min: minMinutes, max: maxMinutes },
    intensity: intensityFor(z, hrZones(limits.hrZones)),
    targetStrain: null,
    strainSoFar: null,
  };
}

/** Buổi sau lớp lọc hồ sơ; `null` khi lớp lọc phải đổi môn hay hạ vùng, tức là buổi vượt giới hạn. */
function withinProfile(choice: WorkoutChoice, limits: WorkoutLimits): TrainingPrescription | null {
  const wanted = prescriptionOf(choice, limits);
  const { prescription: safe } = applySafety(wanted, limits.profile, limits.age, limits.hrZones);
  if (safe.sport !== wanted.sport || safe.intensity.zone !== wanted.intensity.zone) return null;
  // `applySafety` giữ nguyên cách đo của buổi giãn cơ; thuốc ảnh hưởng nhịp tim thì không nêu nhịp/phút.
  const intensity = isStretch(wanted) && limits.profile.hrMedication !== "none" ? intensityFor(1, null) : safe.intensity;
  return { ...wanted, intensity };
}

/** Giới hạn của hôm nay, để gửi cho mô hình và để kiểm chữ. */
export function workoutBounds(rules: Pick<DayAdvice, "alerts">, limits: WorkoutLimits): WorkoutBounds {
  const probe = (sport: WorkoutSport, zone: number): boolean => withinProfile({ sport, zone, minMinutes: 30, maxMinutes: 30 }, limits) !== null;
  const zones = [5, 4, 3, 2, 1];
  const restLevel = isUnwellDay(rules, limits) || limits.strainCapReached;
  const maxZone = restLevel ? PRESCRIPTION.rest.zone : (zones.find((z) => probe("cycling", z)) ?? 1);
  const maxMinutes = restLevel ? PRESCRIPTION.rest.duration.max : strainCapOf(limits.profile) === null ? MAX_MINUTES : CAPPED_MAX_MINUTES;
  const allowed: readonly WorkoutSport[] = limits.strainCapReached ? ["stretching"] : restLevel ? ["walking", "stretching"] : WORKOUT_SPORTS;
  return {
    maxZone,
    maxMinutes,
    maxRpe: RPE_BY_ZONE[maxZone as keyof typeof RPE_BY_ZONE].max,
    sports: allowed.filter((s) => probe(s, 1)),
    restLevel,
  };
}

/** Kê bài từ lựa chọn của mô hình; `null` khi số vô lý hoặc vượt giới hạn. */
export function buildWorkout(choice: WorkoutChoice, limits: WorkoutLimits, bounds: WorkoutBounds): TrainingPrescription | null {
  const { sport, zone, minMinutes, maxMinutes } = choice;
  if (![zone, minMinutes, maxMinutes].every(Number.isInteger)) return null;
  if (zone < 1 || zone > bounds.maxZone || minMinutes < MIN_MINUTES || minMinutes > maxMinutes || maxMinutes > bounds.maxMinutes) return null;
  return bounds.sports.includes(sport) ? withinProfile(choice, limits) : null;
}

/** Tên môn kèm mã, để mô hình trả đúng mã. */
export const sportMenu = (sports: readonly WorkoutSport[]): Record<string, string> =>
  Object.fromEntries(sports.map((s) => [s, s === "stretching" ? "giãn cơ" : (sportLabel(s) ?? s)]));
