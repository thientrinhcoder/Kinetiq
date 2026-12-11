// Strain ngày và từng buổi, tải cơ bắp (Spec §6.1–§6.4, độ phủ đeo §3.1). Hàm thuần, không I/O.
//
// Quyết định chủ dự án 11/12/2026:
// - HRmax theo thứ tự: `profile.hrMaxBpm` (Garmin `maxHeartRateUsed`); không có thì 208 − 0,7 × tuổi;
//   không có tuổi thì nhịp cao nhất 28 ngày do lớp gọi truyền vào, gắn cờ `default_profile_used`.
//   Không dùng nhịp cao nhất của một ngày làm HRmax.
// - HRrest là μ của nền nhịp nghỉ, lớp gọi truyền vào.
// - Cửa sổ ngày D đã được lớp gọi cắt ở giờ đi ngủ: hàm chỉ tính trên mẫu nhận được.
import { HR_ZONES, STRAIN, VALIDITY } from "./params/v1.js";
import type {
  ActivityInput,
  ActivityStrain,
  DayHrInput,
  HrSample,
  LocalDate,
  ProfileInput,
  ScoreComponent,
  ScoreFlag,
  Sex,
  StrainResult,
  StrengthSet,
} from "./types.js";
import { wearCoverage } from "./validate.js";

const MIN_MS = 60_000;
const MAX_GAP_MS = STRAIN.maxSampleGapMinutes * MIN_MS;

export interface HrReserveParams {
  hrRestBpm: number;
  hrMaxBpm: number;
}

export interface TrimpParams extends HrReserveParams {
  sex: Sex;
}

export type HrMaxSource = "profile" | "age" | "max_28d";

export interface HrMaxResolution {
  /** `null` khi không có HRmax hồ sơ, tuổi lẫn nhịp cao nhất 28 ngày. */
  bpm: number | null;
  source: HrMaxSource | null;
  flags: ScoreFlag[];
}

const positive = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v) && v > 0;

/**
 * HRmax (Spec §6.1): hồ sơ → 208 − 0,7 × tuổi → nhịp cao nhất 28 ngày (cờ `default_profile_used`).
 * Tuổi = năm của ngày `date` − năm sinh (hồ sơ chỉ có năm sinh).
 */
export function resolveHrMax(args: {
  profile: Pick<ProfileInput, "hrMaxBpm" | "birthYear">;
  date: LocalDate;
  /** Nhịp cao nhất trong 28 ngày trước, do lớp gọi tính; không phải nhịp cao nhất của một ngày. */
  maxHr28dBpm: number | null;
}): HrMaxResolution {
  const { profile, date, maxHr28dBpm } = args;
  if (positive(profile.hrMaxBpm)) return { bpm: profile.hrMaxBpm, source: "profile", flags: [] };
  if (profile.birthYear !== null && Number.isFinite(profile.birthYear)) {
    const age = Number(date.slice(0, 4)) - profile.birthYear;
    if (age > 0) {
      const { intercept, slope } = STRAIN.hrMaxFormula;
      return { bpm: intercept - slope * age, source: "age", flags: [] };
    }
  }
  if (positive(maxHr28dBpm)) return { bpm: maxHr28dBpm, source: "max_28d", flags: ["default_profile_used"] };
  return { bpm: null, source: null, flags: [] };
}

/** % dự trữ nhịp tim (Spec §6.1): x = clamp((HR − HRrest) / (HRmax − HRrest), 0, 1). */
export function heartRateReserve(bpm: number, { hrRestBpm, hrMaxBpm }: HrReserveParams): number {
  const reserve = hrMaxBpm - hrRestBpm;
  if (!(reserve > 0)) return 0;
  return Math.min(1, Math.max(0, (bpm - hrRestBpm) / reserve));
}

/** TRIMP một phút ở cường độ x (Spec §6.2): x × 0,64 × e^(b × x); x < 0,30 cho 0. */
export function trimpPerMinute(x: number, sex: Sex): number {
  if (!(x >= STRAIN.trimpMinReserve)) return 0;
  return x * STRAIN.trimpFactor * Math.exp(STRAIN.trimpB[sex] * x);
}

/** Mẫu 30–230 bpm, thời điểm hợp lệ, sắp tăng dần. */
function validSamples(samples: readonly HrSample[]): HrSample[] {
  const { min, max } = VALIDITY.hrSampleBpm;
  return samples
    .filter((s) => Number.isFinite(s.ts.getTime()) && Number.isFinite(s.bpm) && s.bpm >= min && s.bpm <= max)
    .sort((a, b) => a.ts.getTime() - b.ts.getTime());
}

/**
 * TRIMP Banister (Spec §6.2) = Σ Δtᵢ × xᵢ × 0,64 × e^(b × xᵢ) với mọi mẫu có xᵢ ≥ 0,30.
 *
 * - Bỏ mẫu ngoài 30–230 bpm trước, rồi sắp theo thời điểm.
 * - Δtᵢ = phút tới mẫu kế trong toàn chuỗi, tối đa 5 phút; mẫu cuối chuỗi không cộng (cùng quy ước
 *   `wearCoverage`). Mẫu dưới 30% dự trữ vẫn làm "mẫu kế" cho mẫu trước nó nhưng không cộng.
 * - Có `range` (một buổi tập `[start, start + duration)`): chỉ cộng mẫu trong khoảng, Δt cắt ở cuối khoảng.
 *   Mẫu kế vẫn tìm trong toàn chuỗi, nên phút cuối của buổi tập không bị mất.
 */
export function trimp(samples: readonly HrSample[], params: TrimpParams, range?: { start: Date; end: Date }): number {
  const series = validSamples(samples);
  const from = range ? range.start.getTime() : -Infinity;
  const to = range ? range.end.getTime() : Infinity;
  let total = 0;
  for (let i = 0; i + 1 < series.length; i += 1) {
    const t = series[i]!.ts.getTime();
    if (t < from || t >= to) continue;
    const dtMs = Math.min(series[i + 1]!.ts.getTime() - t, MAX_GAP_MS, to - t);
    if (!(dtMs > 0)) continue;
    total += (dtMs / MIN_MS) * trimpPerMinute(heartRateReserve(series[i]!.bpm, params), params.sex);
  }
  return total;
}

/**
 * Cường độ đại diện `x_z` của 5 vùng, theo % dự trữ (quy tắc đổi của dự phòng theo vùng, Spec §6.2):
 * - Có vùng Garmin của người dùng (`hrZoneFloorsBpm`, ngưỡng dưới vùng 1–5 theo nhịp): vùng z là
 *   `[ngưỡng z, ngưỡng z + 1)`, vùng 5 lên tới HRmax; lấy nhịp giữa vùng rồi đổi sang % dự trữ bằng
 *   `heartRateReserve` (kẹp 0–1).
 * - Không có: vùng Karvonen §8 (`HR_ZONES`) đã là % dự trữ, lấy điểm giữa: 0,55; 0,65; 0,75; 0,85; 0,95.
 */
export function zoneReserveMidpoints(
  params: HrReserveParams,
  zoneFloorsBpm: ProfileInput["hrZoneFloorsBpm"],
): [number, number, number, number, number] {
  if (zoneFloorsBpm) {
    const mid = (z: number) => {
      const lo = zoneFloorsBpm[z]!;
      const hi = z < 4 ? zoneFloorsBpm[z + 1]! : Math.max(params.hrMaxBpm, lo);
      return heartRateReserve((lo + hi) / 2, params);
    };
    return [mid(0), mid(1), mid(2), mid(3), mid(4)];
  }
  const [z1, z2, z3, z4, z5] = HR_ZONES.map((z) => (z.from + z.to) / 2);
  return [z1!, z2!, z3!, z4!, z5!];
}

/** TRIMP dự phòng theo vùng (Spec §6.2): Σ_z (giây_z / 60) × x_z × 0,64 × e^(b × x_z). */
export function zoneTrimp(
  zoneSec: ActivityInput["hrZoneSec"],
  params: TrimpParams,
  zoneFloorsBpm: ProfileInput["hrZoneFloorsBpm"],
): number {
  if (!zoneSec) return 0;
  const xs = zoneReserveMidpoints(params, zoneFloorsBpm);
  return zoneSec.reduce((sum, sec, z) => {
    const minutes = Number.isFinite(sec) && sec > 0 ? sec / 60 : 0;
    return sum + minutes * trimpPerMinute(xs[z]!, params.sex);
  }, 0);
}

/** Thang 0–21 (Spec §6.3): Strain = clamp(6,5 × ln(1 + TRIMP / 25), 0, 21). Đơn điệu không giảm theo TRIMP. */
export function strainFromTrimp(t: number): number {
  const { a, c, max } = STRAIN.scale;
  if (!(t > 0)) return 0;
  return Math.min(max, Math.max(0, a * Math.log1p(t / c)));
}

/**
 * Tải cơ bắp (Spec §6.4): Σ lần × kg theo từng hiệp; bài không tạ dùng 0,5 × cân nặng cơ thể. Chưa có
 * cân nặng thì bỏ hiệp không tạ và đếm vào `skippedSets`. Chỉ hiển thị, không cộng vào Strain.
 */
export function muscularLoadKg(
  sets: readonly StrengthSet[],
  bodyWeightKg: number | null,
): { kg: number; skippedSets: number } {
  let kg = 0;
  let skippedSets = 0;
  for (const s of sets) {
    if (!(Number.isFinite(s.reps) && s.reps > 0)) continue;
    if (s.weightKg !== null) {
      if (Number.isFinite(s.weightKg) && s.weightKg > 0) kg += s.reps * s.weightKg;
    } else if (positive(bodyWeightKg)) {
      kg += s.reps * STRAIN.bodyweightFactor * bodyWeightKg;
    } else {
      skippedSets += 1;
    }
  }
  return { kg, skippedSets };
}

export interface DayStrainInput {
  /** Cửa sổ `[dậy D, ngủ đêm D)` đã cắt, mẫu nhịp tim và buổi tập của ngày D. */
  day: DayHrInput;
  profile: ProfileInput;
  /** HRrest = μ nền nhịp nghỉ (Spec §6.1); `null` khi chưa có nền. */
  hrRestBpm: number | null;
  /** Nhịp cao nhất 28 ngày, chỉ dùng khi thiếu cả HRmax hồ sơ lẫn tuổi. */
  maxHr28dBpm: number | null;
  /** Cân nặng cơ thể cho bài không tạ; `null` thì bỏ các hiệp đó. */
  bodyWeightKg: number | null;
}

const component = (key: string, value: number | null, unit: ScoreComponent["unit"]): ScoreComponent => ({
  key,
  value,
  unit,
  baseline: null,
  z: null,
  weight: null,
  contribution: null,
});

/**
 * Strain ngày D (Spec §6.3) và từng buổi.
 *
 * - Có mẫu nhịp tim hợp lệ: Strain ngày tính từ toàn bộ mẫu nhận được; Strain từng buổi tính riêng trên
 *   mẫu trong `[start, start + duration)`. Không cộng Strain các buổi để ra Strain ngày.
 * - Không có mẫu nào: dự phòng theo vùng cho từng buổi, Strain ngày = thang của Σ TRIMP các buổi, cờ
 *   `activities_only`.
 * - Độ phủ đeo < 60% cửa sổ (giờ thức) thì gắn `low_wear_coverage`, Strain vẫn tính.
 * - Thiếu HRmax hoặc HRrest (hoặc HRmax ≤ HRrest): không tính được TRIMP, Strain 0, cờ
 *   `strain_not_computable`.
 * - Chưa có cân nặng nên bỏ hiệp không tạ khỏi tải cơ bắp: cờ `bodyweight_sets_skipped`.
 */
export function computeDayStrain(input: DayStrainInput): StrainResult {
  const { day, profile, hrRestBpm, bodyWeightKg } = input;
  const flags = new Set<ScoreFlag>();
  const hrMax = resolveHrMax({ profile, date: day.date, maxHr28dBpm: input.maxHr28dBpm });
  for (const f of hrMax.flags) flags.add(f);

  const samples = validSamples(day.samples);
  const coverage = wearCoverage(samples, day.window) ?? 0;
  if (coverage < VALIDITY.wearCoverageMin) flags.add("low_wear_coverage");

  const activitiesOnly = samples.length === 0;
  if (activitiesOnly) flags.add("activities_only");

  const params: TrimpParams | null =
    hrMax.bpm !== null && hrRestBpm !== null && Number.isFinite(hrRestBpm) && hrMax.bpm > hrRestBpm
      ? { hrRestBpm, hrMaxBpm: hrMax.bpm, sex: profile.sex }
      : null;
  if (!params) flags.add("strain_not_computable");

  let skippedSets = 0;
  const activities: ActivityStrain[] = day.activities.map((a) => {
    let t = 0;
    if (params) {
      t = activitiesOnly
        ? zoneTrimp(a.hrZoneSec, params, profile.hrZoneFloorsBpm)
        : trimp(samples, params, { start: a.start, end: new Date(a.start.getTime() + a.durationSec * 1000) });
    }
    const load = muscularLoadKg(a.strengthSets, bodyWeightKg);
    skippedSets += load.skippedSets;
    return { activityId: a.id, trimp: t, strain: strainFromTrimp(t), muscularLoadKg: load.kg };
  });
  if (skippedSets > 0) flags.add("bodyweight_sets_skipped");

  const dayTrimp = !params ? 0 : activitiesOnly ? activities.reduce((s, a) => s + a.trimp, 0) : trimp(samples, params);
  const muscularLoad = activities.reduce((s, a) => s + a.muscularLoadKg, 0);

  return {
    value: strainFromTrimp(dayTrimp),
    trimp: dayTrimp,
    activities,
    muscularLoadKg: muscularLoad,
    wearCoverage: coverage,
    components: [
      component("trimp", dayTrimp, "trimp"),
      component("hr_max", hrMax.bpm, "bpm"),
      component("hr_rest", hrRestBpm, "bpm"),
      component("wear_coverage", coverage, "ratio"),
      component("muscular_load", muscularLoad, "kg"),
    ],
    flags: [...flags],
  };
}
