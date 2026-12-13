// Kiểu đầu vào chuẩn hoá và kết quả của công thức điểm (Spec §3). `packages/scoring` không đọc DB
// hay payload thô: lớp gọi (worker) đổi dòng bảng chuẩn hoá sang các kiểu dưới đây.

/** Ngày sinh lý hoặc ngày lịch dạng `YYYY-MM-DD` (giờ Việt Nam). */
export type LocalDate = string;

export type Sex = "male" | "female" | "unspecified";

/** Hồ sơ người dùng; trường thiếu dùng mặc định trong `params/v1.ts`. */
export interface ProfileInput {
  birthYear: number | null;
  sex: Sex;
  /** Nền nhu cầu ngủ người dùng tự chỉnh, phút (390–570); null thì theo tuổi. */
  sleepNeedBaseMin: number | null;
  /** HRmax người dùng đặt trên nguồn (Garmin), nếu có. */
  hrMaxBpm: number | null;
  /** Vùng nhịp tim người dùng đặt trên nguồn: ngưỡng dưới vùng 1–5, nếu có. */
  hrZoneFloorsBpm: readonly [number, number, number, number, number] | null;
}

/** Giấc ngủ chính của đêm, gắn vào ngày thức dậy. */
export interface NightInput {
  date: LocalDate;
  sleepStart: Date;
  sleepEnd: Date;
  asleepMin: number;
  stageMin: { deep: number | null; light: number | null; rem: number | null; awake: number | null };
  awakeCount: number | null;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  respirationBrpm: number | null;
  spo2SleepAvgPct: number | null;
  /** Tổng phút ngủ trưa trong ngày sinh lý trước đêm này. */
  napMin: number;
  /** Điểm ngủ của nguồn, chỉ để đối chiếu, không vào công thức. */
  vendorSleepScore: number | null;
}

export interface HrSample {
  ts: Date;
  bpm: number;
}

export interface StrengthSet {
  category: string;
  reps: number;
  /** Tạ (kg); null là bài không tạ. */
  weightKg: number | null;
}

export interface ActivityInput {
  id: string;
  type: string;
  start: Date;
  durationSec: number;
  avgHrBpm: number | null;
  /** Giây trong vùng 1–5 do nguồn tính, dùng khi thiếu chuỗi nhịp tim. */
  hrZoneSec: readonly [number, number, number, number, number] | null;
  strengthSets: readonly StrengthSet[];
  /** Training Load của nguồn cho buổi này (Garmin `activityTrainingLoad`, ≥ 0); vắng thì null hoặc không có. */
  trainingLoad?: number | null;
}

/** Dữ liệu một ngày sinh lý cho Strain. */
export interface DayHrInput {
  date: LocalDate;
  window: { start: Date; end: Date };
  samples: readonly HrSample[];
  activities: readonly ActivityInput[];
}

/** Một giá trị trong cửa sổ nền 28 ngày; `excluded` là ngày ốm hoặc không hợp lệ. */
export interface BaselineValue {
  date: LocalDate;
  value: number;
  excluded?: boolean;
}

export type CalibrationStage = "learning" | "provisional" | "full";

export interface BaselineStats {
  /** Số giá trị hợp lệ trong cửa sổ. */
  n: number;
  stage: CalibrationStage;
  /** Trung vị; null khi n = 0. */
  mu: number | null;
  /** σ đã áp sàn; null khi n = 0. */
  sigma: number | null;
}

/** Cờ chất lượng và điều kiện đã áp, hiển thị ở phần "Vì sao". */
export type ScoreFlag =
  | "missing_hrv"
  | "main_sleep_too_short"
  | "low_wear_coverage"
  | "activities_only"
  | "provisional"
  | "cap_illness_signs"
  | "cap_journal_sick"
  | "cap_skin_temp"
  | "rhr_component_skipped"
  | "respiration_component_skipped"
  | "default_profile_used"
  /** Ngày không có bản giấc ngủ Garmin: "Chưa có giấc ngủ chính đêm qua" (Spec §3.2.1). */
  | "no_main_sleep"
  /** Nền cá nhân học lại vì đổi thiết bị (Spec §3.2.5). */
  | "device_changed"
  /** Thiếu HRmax hoặc nhịp nghỉ nền nên không tính được TRIMP; Strain bằng 0 (Spec §6.1). */
  | "strain_not_computable"
  /** Thiếu HRmax hoặc nhịp nghỉ nền (hoặc HRmax ≤ nhịp nghỉ) nên không tính được Căng thẳng (Spec §16). */
  | "stress_not_computable"
  /** Chưa có cân nặng nên bỏ các hiệp không tạ khỏi tải cơ bắp (Spec §6.4). */
  | "bodyweight_sets_skipped"
  /** Có buổi không có Training Load lẫn TRIMP nên bị bỏ khỏi tải (Spec §19.1). */
  | "session_load_missing"
  /** Có buổi trong 7 ngày gần nhất phải dùng TRIMP thay Training Load của nguồn (Spec §19.1). */
  | "trimp_fallback_used"
  /** Chưa có đủ ngày cảm nhận năng lượng 1–5 để hiệu chỉnh trọng số Sẵn sàng tập (Spec §20.5). */
  | "readiness_uncalibrated";

/** Một thành phần của điểm cho phần "Vì sao". */
export interface ScoreComponent {
  key: string;
  /** Giá trị đo được (đơn vị theo `unit`). */
  value: number | null;
  unit: "ms" | "bpm" | "brpm" | "pct" | "min" | "trimp" | "kg" | "ratio";
  /** Nền cá nhân cùng đơn vị, nếu có. */
  baseline: number | null;
  z: number | null;
  weight: number | null;
  /** Phần đóng góp vào Z tổng (w·z / Σw), nếu có. */
  contribution: number | null;
}

export interface RecoveryResult {
  /** Số thực 1–99; null khi không tính được (thiếu HRV, đang học). */
  value: number | null;
  band: "green" | "yellow" | "red" | null;
  stage: CalibrationStage;
  z: number | null;
  /** Trần đã áp, nếu có. */
  cap: number | null;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

export interface SleepSecondary {
  efficiencyPct: number | null;
  consistency: number | null;
  restorativePct: number | null;
  debtMin: number;
}

export interface SleepResult {
  /** Số thực 0–100; null khi không có giấc ngủ chính. */
  value: number | null;
  band: "optimal" | "sufficient" | "insufficient" | null;
  needMin: number;
  needParts: { baseMin: number; strainBonusMin: number; debtMin: number; napDeductionMin: number };
  secondary: SleepSecondary;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

export interface ActivityStrain {
  activityId: string;
  trimp: number;
  strain: number;
  /** Khối lượng tập sức mạnh (kg), 0 nếu không có. */
  muscularLoadKg: number;
}

export interface StrainResult {
  /** Số thực 0–21. */
  value: number;
  trimp: number;
  activities: ActivityStrain[];
  muscularLoadKg: number;
  wearCoverage: number;
  components: ScoreComponent[];
  flags: ScoreFlag[];
}

export type LoadBand = "decreasing" | "optimal" | "high" | "too_fast";

export interface LoadResult {
  acute: number;
  chronic: number;
  acwr: number;
  diffPct: number;
  band: LoadBand;
  monotony: number | null;
}

export interface TargetStrainResult {
  center: number;
  range: { min: number; max: number };
  cap: number | null;
}

export interface HrZoneRange {
  zone: 1 | 2 | 3 | 4 | 5;
  fromBpm: number;
  toBpm: number;
}
