// Kê một buổi tập (Spec §10.2): môn, thời lượng, vùng nhịp tim kèm khoảng nhịp/phút (§8) và Strain mục tiêu (§6.5,
// đã qua trần §10.2 của `recommend()`). Hàm thuần, không I/O: cùng đầu vào cho cùng kết quả. Lớp lọc an toàn theo
// hồ sơ nằm ở `safety.ts` và áp sau hàm này.
//
// Bảng buổi kê theo driver của `recommend()`:
// - ốm, cảnh báo §9: đi bộ nhẹ 10–20 phút vùng 1 nếu muốn, còn lại nghỉ;
// - dải đỏ: đi bộ 30 phút vùng 1, sau đó giãn cơ 15 phút;
// - chuỗi Strain cao, dải vàng: vùng 2, 30–45 phút (dải vàng với môn sức mạnh: sức mạnh kỹ thuật nhẹ);
// - xanh, ACWR > 1,3: vùng 2 dài 60–75 phút;
// - xanh: theo vùng của mục tiêu thể lực (`zoneGuidance.focusZone`): vùng 2 dài 60–75 phút, vùng 3 tempo 30–45 phút,
//   buổi chất lượng vùng 4 45–60 phút theo môn quen (hoặc sức mạnh nặng), hoặc 4 × 4 phút vùng 5 (Biohacking, khởi
//   động 10 phút, nghỉ 3 phút vùng 1–2 giữa hiệp); chưa có vùng thì buổi chất lượng vùng 4. Biohacking ở vùng 2 kê
//   45–60 phút (buổi vùng 2 liên tục của bảng kiểm); Tăng cường với tải thấp (`build_load`) kê vùng 2 75–90 phút.
// Buổi vùng 1–2 cần môn sức bền: môn quen không phải sức bền (bóng, sức mạnh, môn lạ) thì đổi sang đi bộ.
import type {
  AdviceWindow,
  RecommendationDriver,
  RecoveryZone,
  TrainingIntensity,
  TrainingPrescription,
  ZoneGuidance,
} from "@kinetiq/contracts";
import { hrZones, type HrZonesInput, type HrZonesResult } from "../hr-zones.js";
import { STRAIN } from "../params/v1.js";
import { RECOMMEND } from "./params.js";
import type { HrZoneRange } from "../types.js";
import { PRESCRIPTION_COPY, capitalize, sportLabel } from "./safety-copy.js";

/** Vùng nhịp tim 1–5 (Spec §8); hợp đồng để `zone` là số nguyên 1–5. */
type Zone = HrZoneRange["zone"];

/** Ép số vùng về 1–5. */
const asZone = (zone: number): Zone => Math.min(5, Math.max(1, Math.round(zone))) as Zone;
type Range = { min: number; max: number };

/** Nhóm môn theo tải lên khớp, dùng cho chọn môn và đổi môn khi chấn thương. */
export type SportKind = "impact" | "ball" | "swim" | "strength" | "endurance";

const SPORT_KINDS: Record<string, SportKind> = {
  running: "impact",
  trail_running: "impact",
  treadmill_running: "impact",
  indoor_running: "impact",
  track_running: "impact",
  jump_rope: "impact",
  soccer: "ball",
  basketball: "ball",
  volleyball: "ball",
  tennis: "ball",
  badminton: "ball",
  pickleball: "ball",
  swimming: "swim",
  lap_swimming: "swim",
  open_water_swimming: "swim",
  strength_training: "strength",
  cycling: "endurance",
  indoor_cycling: "endurance",
  road_biking: "endurance",
  mountain_biking: "endurance",
  rowing: "endurance",
  indoor_rowing: "endurance",
  hiking: "endurance",
  walking: "endurance",
};

/** Nhóm của mã môn; `null` khi không có môn hoặc môn không có trong bảng. */
export const sportKind = (sport: string | null): SportKind | null => (sport === null ? null : (SPORT_KINDS[sport] ?? null));

export const PRESCRIPTION = {
  walkingSport: "walking",
  cyclingSport: "cycling",
  rest: { zone: 1, duration: { min: 10, max: 20 } },
  red: { zone: 1, duration: { min: 30, max: 30 } },
  zone2: { zone: 2, duration: { min: 30, max: 45 } },
  longZone2: { zone: 2, duration: { min: 60, max: 75 } },
  quality: { zone: 4, duration: { min: 45, max: 60 } },
  tempo: { zone: 3, duration: { min: 30, max: 45 } },
  /** 4 × 4 phút vùng 5, nghỉ 3 phút giữa hiệp, kèm khởi động và thả lỏng. */
  intervals: { zone: 5, duration: { min: 40, max: 45 } },
  /** Biohacking: buổi vùng 2 liên tục, đủ dài để tính là buổi vùng 2 dài của bảng kiểm (≥ 45 phút). */
  biohackZone2: { zone: 2, duration: RECOMMEND.checklist.zone2SessionMin },
  /** Tăng cường với tải 7/28 ngày thấp: vùng 2 dài hơn thường lệ để kéo tải lên. */
  buildLoad: { zone: 2, duration: RECOMMEND.zoneGuidance.buildLoadSessionMin },
  stretch: { zone: 1, duration: { min: 10, max: 10 } },
  /** Môn sức mạnh từ vùng này trở lên là sức mạnh nặng. */
  heavyStrengthFromZone: 4,
} as const satisfies Record<string, unknown>;

/** Thang gắng sức Borg CR10 theo vùng (Spec §10.9); RPE ≤ `talkTestMax` kèm "vẫn nói chuyện được thành câu". */
export const RPE_BY_ZONE: Record<Zone, Range> = {
  1: { min: 2, max: 3 },
  2: { min: 3, max: 4 },
  3: { min: 5, max: 6 },
  4: { min: 7, max: 8 },
  5: { min: 9, max: 9 },
};
export const RPE_TALK_TEST_MAX = 4;

export interface PrescribeTrainingInput {
  /** Driver của `recommend()` cùng ngày; `none` (chưa đủ dữ liệu) thì không kê. */
  driver: RecommendationDriver;
  /** Dải Hồi phục hôm nay; `null` khi chưa có Hồi phục thì không kê. */
  recoveryZone: RecoveryZone | null;
  /** `Recommendation.targetStrain` (đã qua trần §10.2); `null` khi chưa có Strain mục tiêu. */
  target: { min: number | null; max: number } | null;
  /** Môn tập nhiều nhất 28 ngày (mã môn của nguồn); `null` khi chưa có hoạt động. */
  topSport28d: string | null;
  /** Đầu vào vùng nhịp tim §8: vùng Garmin nếu hợp lệ, không thì Karvonen; thiếu cả hai thì dùng RPE. */
  hrZones: HrZonesInput;
  /** Strain đã đạt từ sáng tới lúc xem; chỉ đọc ở khung `training`. */
  strainSoFar?: number | null;
  window: AdviceWindow;
  /** Vùng nên tập theo mục tiêu thể lực (`facts.zoneGuidance.focusZone`); chỉ đọc ở driver `recovery_green`. */
  focusZone?: number | null;
  /** Mục tiêu và lý do của `facts.zoneGuidance`: chọn độ dài buổi vùng 2 (Biohacking, `build_load`). */
  zoneGuidance?: Pick<ZoneGuidance, "goal" | "reason"> | null;
}

const round1 = (v: number): number => Math.min(STRAIN.scale.max, Math.max(0, Math.round(v * 10) / 10));

/** Cường độ theo vùng: khoảng nhịp/phút khi có vùng nhịp tim, không có thì thang gắng sức. */
export function intensityFor(zone: number, zones: HrZonesResult | null): TrainingIntensity {
  const z = asZone(zone);
  const range = zones?.zones.find((r) => r.zone === z);
  if (range === undefined) return rpeIntensity(z);
  const min = Math.round(range.fromBpm);
  const max = Math.max(min, Math.round(range.toBpm));
  return { mode: "hr", zone: z, bpm: { min, max } };
}

/** Cường độ theo thang gắng sức của vùng (không có nhịp/phút). */
export function rpeIntensity(zone: number): TrainingIntensity {
  const z = asZone(zone);
  const rpe = RPE_BY_ZONE[z];
  return { mode: "rpe", zone: z, rpe: { ...rpe }, talkTest: rpe.max <= RPE_TALK_TEST_MAX };
}

/** Tên hoạt động đứng đầu câu kê bài, dựng từ môn và vùng. */
export function activityName(sport: string | null, zone: number): string {
  const { activity } = PRESCRIPTION_COPY;
  if (sport === null) {
    if (zone === 1) return activity.stretch;
    return zone >= PRESCRIPTION.quality.zone ? activity.qualityGeneric : activity.generic;
  }
  if (sport === PRESCRIPTION.walkingSport) return zone === 1 ? activity.walkLight : zone === 2 ? activity.walk : activity.walkBrisk;
  if (sportKind(sport) === "strength") return zone >= PRESCRIPTION.heavyStrengthFromZone ? activity.strengthHeavy : activity.strengthLight;
  const name = sportLabel(sport);
  if (name !== null) return capitalize(name);
  return zone >= PRESCRIPTION.quality.zone ? activity.qualityGeneric : activity.generic;
}

/**
 * Thân câu kê bài (môn, thời lượng, cường độ), ví dụ `Đạp xe 40–50 phút vùng 2 (118–135 nhịp/phút)` hoặc
 * `Đạp xe 40 phút ở mức gắng sức 3–4/10 (vẫn nói chuyện được thành câu)`. Lớp lọc an toàn dựng lại thân câu sau khi
 * đổi môn, vùng hay cường độ và giữ nguyên đuôi câu.
 */
export function describeSession(p: Pick<TrainingPrescription, "sport" | "durationMin" | "intensity">): string {
  const { intensity: i, durationMin: d } = p;
  const effort = i.mode === "hr" ? PRESCRIPTION_COPY.hr(i.zone, i.bpm.min, i.bpm.max) : PRESCRIPTION_COPY.rpe(i.rpe.min, i.rpe.max, i.talkTest);
  return `${activityName(p.sport, i.zone)} ${PRESCRIPTION_COPY.duration(d.min, d.max)} ${effort}`;
}

/** Buổi là giãn cơ (không môn, vùng 1). */
export const isStretch = (p: Pick<TrainingPrescription, "sport" | "intensity">): boolean => p.sport === null && p.intensity.zone === 1;

/**
 * Giãn cơ 10 phút vùng 1, giữ Strain mục tiêu và Strain đã đạt. Cường độ giữ cách đo của buổi gốc: buổi đang theo
 * RPE (thuốc ảnh hưởng nhịp tim, thiếu vùng nhịp tim) thì giãn cơ cũng theo RPE.
 */
export function stretchSession(p: TrainingPrescription, zones: HrZonesResult | null): TrainingPrescription {
  const zone = PRESCRIPTION.stretch.zone;
  const intensity = p.intensity.mode === "rpe" ? rpeIntensity(zone) : intensityFor(zone, zones);
  const next = { ...p, sport: null, durationMin: { ...PRESCRIPTION.stretch.duration }, intensity };
  return { ...next, label: describeSession(next) };
}

/** Strain còn lại tới trần mục tiêu, không âm, một chữ số thập phân. */
export function remainingStrain(target: { min: number | null; max: number }, strainSoFar: number): number {
  return round1(Math.max(0, target.max - strainSoFar));
}

interface Plan {
  sport: string | null;
  zone: Zone;
  duration: Range;
  suffix: string;
}

/** Môn cho buổi vùng 1–2: môn quen nếu là môn sức bền, chạy hoặc bơi; không thì đi bộ. */
function steadySport(top: string | null): string {
  const kind = sportKind(top);
  return top !== null && (kind === "endurance" || kind === "impact" || kind === "swim") ? top : PRESCRIPTION.walkingSport;
}

/** Buổi dải xanh theo vùng của mục tiêu thể lực; vùng 5 là buổi hiệp ngắn nên môn quen không phải sức bền thì đạp xe. */
function greenPlan(top: string | null, focusZone: number | null | undefined, guidance: PrescribeTrainingInput["zoneGuidance"]): Plan {
  const { suffix } = PRESCRIPTION_COPY;
  switch (focusZone) {
    case 1:
    case 2:
      if (guidance?.reason === "build_load") return { sport: steadySport(top), ...PRESCRIPTION.buildLoad, suffix: suffix.buildLoad };
      if (guidance?.goal === "biohack") return { sport: steadySport(top), ...PRESCRIPTION.biohackZone2, suffix: suffix.base };
      return { sport: steadySport(top), ...PRESCRIPTION.longZone2, suffix: suffix.base };
    case 3:
      return { sport: steadySport(top), ...PRESCRIPTION.tempo, suffix: suffix.tempo };
    case 5: {
      const sport = steadySport(top) === PRESCRIPTION.walkingSport ? PRESCRIPTION.cyclingSport : steadySport(top);
      return { sport, ...PRESCRIPTION.intervals, suffix: suffix.intervals };
    }
    default:
      // Buổi chất lượng theo môn quen (kể cả môn chưa có tên tiếng Việt), hoặc sức mạnh nặng khi môn quen là sức mạnh.
      return { sport: top, ...PRESCRIPTION.quality, suffix: "" };
  }
}

function planFor(
  driver: Exclude<RecommendationDriver, "none">,
  top: string | null,
  focusZone: number | null | undefined,
  guidance: PrescribeTrainingInput["zoneGuidance"],
): Plan {
  const { suffix } = PRESCRIPTION_COPY;
  switch (driver) {
    case "illness":
    case "hrv_low_streak":
    case "rhr_high_streak":
    case "resp_high":
      return { sport: PRESCRIPTION.walkingSport, ...PRESCRIPTION.rest, suffix: suffix.rest };
    case "recovery_red":
      return { sport: PRESCRIPTION.walkingSport, ...PRESCRIPTION.red, suffix: suffix.red };
    case "strain_streak":
      return { sport: steadySport(top), ...PRESCRIPTION.zone2, suffix: suffix.strainStreak };
    case "recovery_yellow":
      // §10.2: "vùng 2, 30–45 phút, hoặc sức mạnh kỹ thuật nhẹ".
      return { sport: sportKind(top) === "strength" ? top : steadySport(top), ...PRESCRIPTION.zone2, suffix: "" };
    case "recovery_green_high_load":
      return { sport: steadySport(top), ...PRESCRIPTION.longZone2, suffix: suffix.longZone2 };
    case "recovery_green":
      return greenPlan(top, focusZone, guidance);
  }
}

function validate(input: PrescribeTrainingInput): void {
  const f = input.focusZone;
  if (f !== undefined && f !== null && !(Number.isInteger(f) && f >= 1 && f <= 5)) {
    throw new RangeError(`Vùng nên tập phải là số nguyên 1–5, nhận ${f}.`);
  }
  const s = input.strainSoFar;
  if (s !== undefined && s !== null && !(Number.isFinite(s) && s >= 0 && s <= STRAIN.scale.max)) {
    throw new RangeError(`Strain đã đạt phải nằm trong 0–${STRAIN.scale.max}, nhận ${s}.`);
  }
  const t = input.target;
  if (t !== null) {
    const ok = (v: number) => Number.isFinite(v) && v >= 0 && v <= STRAIN.scale.max;
    if (!ok(t.max) || (t.min !== null && (!ok(t.min) || t.min > t.max))) {
      throw new RangeError(`Strain mục tiêu không hợp lệ: ${JSON.stringify(t)}.`);
    }
  }
}

/**
 * Buổi tập được kê cho khung `morning` hoặc `training`. Trả `null` (luồng gọi dùng bản lùi) khi chưa có Hồi phục,
 * driver `none` hoặc khung `evening` (khung tổng kết không kê bài). Ở khung `training`, Strain đã đạt từ trần mục
 * tiêu trở lên thì kê giãn cơ 10 phút vùng 1. Ném `RangeError` khi Strain đã đạt, Strain mục tiêu hoặc vùng nhịp
 * tim (`hrZones`) không hợp lệ.
 */
export function prescribeTraining(input: PrescribeTrainingInput): TrainingPrescription | null {
  validate(input);
  if (input.recoveryZone === null || input.driver === "none" || input.window === "evening") return null;

  const zones = hrZones(input.hrZones);
  const plan = planFor(input.driver, input.topSport28d, input.focusZone, input.zoneGuidance);
  const soFar = input.window === "training" ? (input.strainSoFar ?? null) : null;
  const t = input.target;
  const targetStrain = t === null ? null : { min: t.min === null ? null : round1(t.min), max: round1(t.max) };

  const session = { sport: plan.sport, durationMin: { ...plan.duration }, intensity: intensityFor(plan.zone, zones) };
  const prescription: TrainingPrescription = {
    ...session,
    label: describeSession(session) + plan.suffix,
    targetStrain,
    strainSoFar: soFar === null ? null : round1(soFar),
  };

  if (prescription.strainSoFar !== null && targetStrain !== null && prescription.strainSoFar >= targetStrain.max) {
    return stretchSession(prescription, zones);
  }
  return prescription;
}
