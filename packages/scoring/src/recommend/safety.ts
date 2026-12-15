// Lớp lọc an toàn theo hồ sơ (Spec §10.9, ưu tiên §10.1 mục 3): áp lên buổi tập đã kê sau "khuyên đi khám" và
// "ốm" (hai mức đó đã quyết buổi nhẹ trong `recommend()`). Nhiều quy tắc cùng áp thì lấy giới hạn chặt nhất: trần
// vùng thấp nhất, trần Strain thấp nhất, mọi lệnh cấm môn cộng dồn. Hàm thuần, không I/O. Lời khuyên dùng câu cố
// định ở `safety-copy.ts`, không bao giờ chứa tên thuốc, liều, chẩn đoán hay chữ người dùng gõ.
import {
  HEALTH_CONDITIONS,
  INJURY_AREAS,
  type AgentProfile,
  type HealthCondition,
  type InjuryArea,
  type SafetyApplied,
  type SafetyRuleCode,
  type TrainingPrescription,
} from "@kinetiq/contracts";
import type { RecommendationSkipped } from "../alerts.js";
import { hrZones, type HrZonesInput } from "../hr-zones.js";
import { STRAIN } from "../params/v1.js";
import {
  PRESCRIPTION,
  describeSession,
  intensityFor,
  isStretch,
  rpeIntensity,
  sportKind,
  stretchSession,
  type SportKind,
} from "./prescription.js";
import { SAFETY_COPY, SAFETY_NOTES, sportLabel } from "./safety-copy.js";

/** Phần hồ sơ an toàn mà lớp lọc đọc. Dữ liệu từ database có thể chứa giá trị lạ nên được kiểm lại khi chạy. */
export type SafetyProfile = Pick<AgentProfile, "hrMedication" | "conditions" | "injuries" | "pregnant">;

/** Dòng thêm do quy tắc an toàn, kèm phần đặt dòng: tập luyện hoặc dinh dưỡng. */
export interface SafetyExtraLine {
  kind: "training" | "nutrition";
  text: string;
}

export interface SafetyResult {
  prescription: TrainingPrescription;
  /** Quy tắc đã áp theo thứ tự `SAFETY_RULE_CODES`, mỗi mã một lần. */
  applied: SafetyApplied[];
  extraLines: SafetyExtraLine[];
  /** Giá trị hồ sơ lạ đã bỏ qua (vùng chấn thương, bệnh nền ngoài danh mục). */
  skipped: RecommendationSkipped[];
}

export const SAFETY = {
  cardio: { maxZone: 3, strainCap: 12 },
  asthma: { maxZone: 4 },
  pregnancy: { maxZone: 3, strainCap: 10 },
  /** Tuổi dưới mức này áp quy tắc `under_18`. */
  adultAge: 18,
  /** Sức mạnh bị cấm thì đổi sang đi bộ nhanh, không quá vùng này. */
  swappedStrengthMaxZone: 3,
} as const;

const KNOWN_AREAS: ReadonlySet<string> = new Set(INJURY_AREAS);
const KNOWN_CONDITIONS: ReadonlySet<string> = new Set(HEALTH_CONDITIONS);
const round1 = (v: number): number => Math.min(STRAIN.scale.max, Math.max(0, Math.round(v * 10) / 10));

/** Trần Strain chặt nhất của hồ sơ: tim mạch hay tăng huyết áp 12, thai kỳ 10; `null` khi không quy tắc nào đặt trần. */
export function strainCapOf(profile: SafetyProfile): number | null {
  const conditions = profile.conditions as readonly string[];
  const caps: number[] = [];
  if (conditions.includes("cardiovascular") || conditions.includes("hypertension")) caps.push(SAFETY.cardio.strainCap);
  if (profile.pregnant === true) caps.push(SAFETY.pregnancy.strainCap);
  return caps.length > 0 ? Math.min(...caps) : null;
}

/**
 * Strain mục tiêu sau trần an toàn của hồ sơ, làm tròn một chữ số. Đây là nguồn duy nhất cho mọi nơi hiện Strain mục
 * tiêu (kê bài, chip, tổng kết tối, tin Telegram), để không nơi nào vượt trần. Khi cận dưới chạm hay vượt trần thì bỏ
 * cận dưới: chỉ còn "tối đa <trần>", không hiện khoảng suy biến kiểu `10,0–10,0`. Không xét tuổi: dưới 18 tuổi vẫn so
 * ngưỡng bằng số này, chỉ không hiện số.
 */
export function capStrainTarget(
  target: { min: number | null; max: number } | null,
  profile: SafetyProfile,
): { min: number | null; max: number } | null {
  if (target === null) return null;
  const cap = strainCapOf(profile);
  const max = round1(cap === null ? target.max : Math.min(target.max, cap));
  const min = target.min === null ? null : round1(target.min);
  return { min: min !== null && min < max ? min : null, max };
}

/**
 * Áp quy tắc an toàn lên buổi tập đã kê. `age` là tuổi tính từ `profiles.birth_year` (`null` khi chưa có thì không
 * áp `under_18`); `zonesInput` là cùng đầu vào vùng nhịp tim đã đưa cho `prescribeTraining`, để dựng lại khoảng
 * nhịp/phút khi hạ vùng. Ném `RangeError` khi tuổi âm hoặc không hữu hạn.
 */
export function applySafety(
  prescription: TrainingPrescription,
  profile: SafetyProfile,
  age: number | null,
  zonesInput: HrZonesInput,
): SafetyResult {
  if (age !== null && !(Number.isFinite(age) && age >= 0)) throw new RangeError(`Tuổi phải là số không âm, nhận ${age}.`);

  const skipped: RecommendationSkipped[] = [];
  const conditions = new Set<HealthCondition>();
  for (const c of profile.conditions as readonly string[]) {
    if (KNOWN_CONDITIONS.has(c)) conditions.add(c as HealthCondition);
    else skipped.push({ rule: `condition_${c}`, reason: SAFETY_COPY.skipped.condition });
  }
  const areas = new Set<InjuryArea>();
  for (const injury of profile.injuries as readonly { area: string }[]) {
    if (KNOWN_AREAS.has(injury.area)) areas.add(injury.area as InjuryArea);
    else skipped.push({ rule: `injury_${injury.area}`, reason: SAFETY_COPY.skipped.injuryArea });
  }

  // Giá trị thuốc lạ coi như có thuốc: bỏ nhịp/phút là hướng an toàn hơn.
  const hrMedication = profile.hrMedication !== "none";
  const cardio = conditions.has("cardiovascular") || conditions.has("hypertension");
  const diabetes = conditions.has("diabetes");
  const asthma = conditions.has("asthma");
  const pregnant = profile.pregnant === true;
  const under18 = age !== null && age < SAFETY.adultAge;
  const knownAreas = INJURY_AREAS.filter((a) => areas.has(a));

  const codes: SafetyRuleCode[] = [];
  if (hrMedication) codes.push("hr_medication");
  if (cardio) codes.push("condition_cardio");
  if (diabetes) codes.push("condition_diabetes");
  if (asthma) codes.push("condition_asthma");
  if (pregnant) codes.push("pregnancy");
  if (under18) codes.push("under_18");
  for (const area of knownAreas) codes.push(`injury_${area}`);

  if (codes.length === 0) return { prescription, applied: [], extraLines: [], skipped };

  // Giới hạn chặt nhất của mọi quy tắc đang áp.
  const zoneCaps: number[] = [];
  if (cardio) zoneCaps.push(SAFETY.cardio.maxZone);
  if (asthma) zoneCaps.push(SAFETY.asthma.maxZone);
  if (pregnant) zoneCaps.push(SAFETY.pregnancy.maxZone);
  const legImpact = areas.has("knee") || areas.has("ankle");
  const upperBody = areas.has("shoulder") || areas.has("wrist");
  const noHeavyStrength = pregnant || under18 || areas.has("lower_back");
  const banned = new Set<SportKind>();
  if (legImpact) {
    banned.add("impact");
    banned.add("ball");
  }
  if (upperBody) {
    banned.add("swim");
    banned.add("strength");
  }

  const zones = hrZones(zonesInput);
  let next = prescription;
  let swappedByInjury = false;
  if (!isStretch(prescription)) {
    let sport = prescription.sport;
    let zone: number = prescription.intensity.zone;
    const kind = sportKind(sport);
    if (kind === "strength" && (banned.has("strength") || (noHeavyStrength && zone >= PRESCRIPTION.heavyStrengthFromZone))) {
      sport = PRESCRIPTION.walkingSport;
      zone = Math.min(zone, SAFETY.swappedStrengthMaxZone);
      swappedByInjury = banned.has("strength") || areas.has("lower_back");
    } else if ((kind !== null && banned.has(kind)) || (legImpact && kind === null)) {
      // Môn lạ hoặc buổi theo môn quen không rõ môn: với chấn thương chân, đổi sang đạp xe cho chắc.
      sport = PRESCRIPTION.cyclingSport;
      swappedByInjury = true;
    }
    zone = Math.min(zone, ...zoneCaps);
    const intensity = hrMedication || prescription.intensity.mode === "rpe" ? rpeIntensity(zone) : intensityFor(zone, zones);
    const session = { sport, durationMin: prescription.durationMin, intensity };
    const oldBase = describeSession(prescription);
    const tail = prescription.label.startsWith(oldBase) ? prescription.label.slice(oldBase.length) : "";
    next = { ...prescription, ...session, label: describeSession(session) + tail };
  }

  // Strain mục tiêu: trần chặt nhất; dưới 18 tuổi không nêu số.
  const capped = capStrainTarget(prescription.targetStrain, profile);
  next = { ...next, targetStrain: under18 ? null : capped };
  if (next.strainSoFar !== null && capped !== null && next.strainSoFar >= capped.max && !isStretch(next)) {
    next = stretchSession(next, zones);
  }

  const extraLines: SafetyExtraLine[] = [];
  if (cardio) extraLines.push({ kind: "training", text: SAFETY_COPY.lines.cardio });
  if (asthma) extraLines.push({ kind: "training", text: SAFETY_COPY.lines.asthma });
  if (knownAreas.length > 0) {
    const names = knownAreas.map((a, i) => (i === 0 ? SAFETY_COPY.injuryAreas[a] : SAFETY_COPY.injuryAreas[a].toLocaleLowerCase("vi")));
    const from = swappedByInjury ? (sportLabel(prescription.sport) ?? SAFETY_COPY.unknownSport) : null;
    const to = swappedByInjury ? sportLabel(next.sport) : null;
    extraLines.push({ kind: "training", text: SAFETY_COPY.lines.injury(names.join(", "), from, to) });
  }
  if (diabetes) extraLines.push({ kind: "nutrition", text: SAFETY_COPY.lines.diabetes });

  return { prescription: next, applied: codes.map((code) => ({ code, note: SAFETY_NOTES[code] })), extraLines, skipped };
}
