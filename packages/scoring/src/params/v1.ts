// Bảng tham số công thức điểm, theo docs/health-metrics-formula-spec.md mục 11.
// Mọi hằng số của công thức nằm ở đây; đổi giá trị nào thì tăng ALGO_VERSION theo mục 12.1.

/** Phiên bản công thức ghi vào mỗi dòng `scores` (Spec §12.1). */
export const ALGO_VERSION = "1.7.0";

/** Nền cá nhân (Spec §2.2). */
export const BASELINE = {
  windowDays: 28,
  /** Dưới số ngày này: "Đang học cơ thể bạn", không có điểm. */
  provisionalMinDays: 7,
  /** Từ số ngày này: điểm đầy đủ; 7–13 ngày là "Tạm tính". */
  fullMinDays: 14,
  /** Hệ số đổi MAD sang σ cho phân phối chuẩn. */
  madToSigma: 1.4826,
  /** Sàn σ nhân hệ số này trong giai đoạn tạm tính. */
  provisionalFloorMultiplier: 1.5,
  zClamp: 3,
  /** Sàn σ theo chỉ số. */
  sigmaFloor: {
    lnHrv: 0.08,
    restingHr: 1.5,
    respiration: 0.3,
    skinTemp: 0.15,
  },
} as const;

/** Kiểm tra hợp lệ đầu vào (Spec §3.1). */
export const VALIDITY = {
  mainSleepMinMinutes: 180,
  hrvMs: { min: 10, max: 250 },
  restingHrBpm: { min: 30, max: 110 },
  respirationBrpm: { min: 8, max: 30 },
  hrSampleBpm: { min: 30, max: 230 },
  /** Mẫu nhịp tim phủ ít nhất tỷ lệ này của giờ thức, không thì gắn cờ "Thiếu dữ liệu đeo". */
  wearCoverageMin: 0.6,
} as const;

/** Ngày sinh lý (Spec §2.1): giấc ngủ chính là bản giấc ngủ nguồn chọn, gắn vào ngày thức dậy. */
export const PHYSIOLOGICAL_DAY = {
  /** Ranh giới ngày khi không có giấc ngủ. */
  defaultBoundaryHour: 4,
  timezone: "Asia/Ho_Chi_Minh",
} as const;

/** Hồi phục (Spec §4). */
export const RECOVERY = {
  weights: { hrv: 0.5, restingHr: 0.25, sleep: 0.15, respiration: 0.1 },
  /** z_sleep = clamp((SP − center) / scale, −3, 3). */
  sleepZ: { center: 85, scale: 15 },
  /** Nhịp thở chỉ phạt khi cao hơn nền quá ngưỡng σ này. */
  respirationPenaltyFromSigma: 1,
  k: 1.0,
  c: 0.25,
  clamp: { min: 1, max: 99 },
  /** Trần an toàn (Spec §4.3). */
  caps: { skinTemp: 50, journalSick: 50, illnessSigns: 40 },
  skinTempCapDeltaC: 1.0,
  /** Dải màu (Spec §4.4). */
  bands: { greenMin: 67, yellowMin: 34 },
} as const;

/** Giấc ngủ (Spec §5). */
export const SLEEP = {
  /** Nền nhu cầu ngủ theo tuổi, phút. */
  baseNeedMinutes: { teen: 510, adult: 450, senior: 420 },
  ageBands: { teenMax: 17, adultMax: 64 },
  /** Người dùng chỉnh nền trong khoảng này. */
  baseNeedRange: { min: 390, max: 570 },
  strainBonus: { perPointAbove: 4, threshold: 10, max: 44 },
  sleepDebt: { weights: [0.5, 0.3, 0.2] as const, max: 60 },
  napDeductionMax: 90,
  fallAsleepMinutes: 15,
  /** Dải (Spec §5.2). */
  bands: { optimalMin: 85, sufficientMin: 70 },
  /** Độ đều (Spec §5.3): số đêm so sánh và mẫu số phút. */
  consistency: { nights: 7, scaleMinutes: 90 },
  /** Giờ dậy mục tiêu khi không đặt báo thức: trung vị số ngày này. */
  wakeTargetMedianDays: 7,
} as const;

/** Strain (Spec §6). */
export const STRAIN = {
  /** HRmax = intercept − slope × tuổi (Tanaka 2001). */
  hrMaxFormula: { intercept: 208, slope: 0.7 },
  trimpMinReserve: 0.2,
  trimpFactor: 0.64,
  trimpB: { male: 1.92, female: 1.67, unspecified: 1.8 },
  maxSampleGapMinutes: 5,
  /** Strain = clamp(a × ln(1 + TRIMP / c), 0, max). */
  scale: { a: 6.5, c: 25, max: 21 },
  /** Bài không tạ: khối lượng = lần × hệ số × cân nặng cơ thể. */
  bodyweightFactor: 0.5,
} as const;

/** Strain mục tiêu (Spec §6.5). */
export const TARGET_STRAIN = {
  centerBase: 4,
  centerPerRecovery: 0.12,
  halfRange: 1.5,
  acwrHigh: { above: 1.3, adjust: -2 },
  acwrLow: { below: 0.8, minRecovery: 67, adjust: 1 },
  caps: { redBand: 10, sickOrIllnessSigns: 8 },
} as const;

/** Tải luyện tập (Spec §7). */
export const LOAD = {
  acuteDays: 7,
  chronicDays: 28,
  chronicFloor: 10,
  bands: { decreasingBelow: 0.8, optimalMax: 1.3, highMax: 1.5 },
  monotonyDays: 7,
  monotonyHigh: 2.0,
} as const;

/**
 * Trạng thái tập luyện (Spec §19). Ngưỡng ACWR dùng chung sàn mãn tính với `LOAD.chronicFloor`; ngưỡng ở đây là
 * của nhãn, tách khỏi dải tải của mục 7 (`LOAD.bands`).
 */
export const TRAINING_STATUS = {
  /** Chuỗi tải không dài quá chừng này ngày trước D (phần dư khởi tạo EWMA 28 ngày còn dưới 0,3%). */
  lookbackDays: 112,
  /** Dưới chừng này ngày chuỗi: "Chưa đủ dữ liệu". */
  minChainDays: 28,
  /** Buổi hợp lệ khi tải ≥ chừng này; chỉ để đếm cho luật "chưa đủ dữ liệu". */
  validSessionMinLoad: 10,
  /** Cần ít nhất chừng này buổi hợp lệ trong `sessionWindowDays` ngày tới hết D. */
  minValidSessions: 3,
  sessionWindowDays: 14,
  acwr: { detrainingBelow: 0.5, lowBelow: 0.8, maintainingBelow: 1.0, highAbove: 1.3, overreachingAbove: 1.5 },
  /** HRV Status của Garmin coi là xấu. `UNBALANCED` trung tính. */
  hrvBad: ["LOW", "POOR"],
  vo2: { windowDays: 28, changeThreshold: 0.5, minSpanDays: 7 },
  /** Số ngày liên tiếp cùng kết quả thô trước khi nhãn hiển thị đổi. */
  confirmDays: 2,
  /** Số ngày gần nhất phát lại quy tắc ổn định để nhãn một ngày không phụ thuộc điểm xuất phát. */
  replayDays: 14,
  /** Số ngày gần nhất liệt kê buổi tập kèm nguồn tải ở `components.sessions`. */
  listedSessionDays: 7,
} as const;

/**
 * Sẵn sàng tập (Spec §20). Trọng số và ngưỡng là lựa chọn của Kinetiq, chưa có số Training Readiness của Garmin để
 * đối chiếu; nhãn "Tạm tính" giữ tới khi đủ `calibrationDays` ngày cảm nhận năng lượng 1–5.
 */
export const READINESS = {
  /** Hồi phục · Sleep Score Garmin · nợ ngủ · tải ACWR · thời gian hồi phục · căng thẳng hôm qua. */
  weights: { recovery: 0.3, sleepScore: 0.1, sleepDebt: 0.1, load: 0.15, recoveryTime: 0.25, stress: 0.1 },
  /** Cần Hồi phục và ít nhất chừng này thành phần có dữ liệu. */
  minComponents: 4,
  /** Điểm tải: 100 tới `fullUntil`, 50 tại `halfAt`, 0 từ `zeroAt` (nội suy tuyến tính giữa các mốc). */
  load: { fullUntil: 1.3, halfAt: 1.5, zeroAt: 2.0 },
  /** Nợ ngủ (phút) ứng với điểm 0. */
  sleepDebtMaxMin: 60,
  /** Thời gian hồi phục (Spec §20.3). */
  recoveryTime: {
    hoursPerLoad: 0.4,
    maxHoursPerSession: 72,
    /** Buổi nặng nhất cộng đủ, các buổi còn lại cộng chừng này phần. */
    extraSessionFactor: 0.5,
    maxTotalHours: 96,
    /** Từ chừng này giờ còn lại trở lên: điểm 0. */
    zeroScoreAtHours: 48,
    /** Chỉ xét buổi kết thúc trong chừng này ngày trước lúc thức dậy. */
    lookbackDays: 5,
  },
  /** Sàn σ của nền căng thẳng ngày (điểm). */
  stressSigmaFloor: 3,
  /** Dải theo điểm đã làm tròn: ≥ 80 · 60–79 · 40–59 · < 40. */
  bandMin: { veryReady: 80, ready: 60, moderate: 40 },
  /** Số ngày cảm nhận năng lượng 1–5 để bỏ nhãn "Tạm tính". */
  calibrationDays: 30,
} as const;

/** Vùng nhịp tim Karvonen (Spec §8), theo % dự trữ nhịp tim. */
export const HR_ZONES = [
  { zone: 1, from: 0.5, to: 0.6 },
  { zone: 2, from: 0.6, to: 0.7 },
  { zone: 3, from: 0.7, to: 0.8 },
  { zone: 4, from: 0.8, to: 0.9 },
  { zone: 5, from: 0.9, to: 1.0 },
] as const;

/** Cảnh báo lệch nền (Spec §9); `illness_signs` dùng cho trần Hồi phục 40 (Spec §4.3). */
export const ALERTS = {
  /** `hrv_low_streak`: z_hrv ≤ −1,0 trong 3 ngày liên tiếp. */
  hrvLowStreak: { zMax: -1.0, days: 3 },
  /** `rhr_high_streak`: rhr ≥ μ + max(2σ, 5) trong 3 ngày liên tiếp. */
  rhrHighStreak: { sigmaMultiplier: 2, minDeltaBpm: 5, days: 3 },
  /** `resp_high`: resp ≥ μ + 1,5 nhịp thở/phút trong 2 đêm liên tiếp. */
  respHigh: { deltaBrpm: 1.5, nights: 2 },
  /** `temp_high`: skin_temp.delta_c ≥ +0,5 trong 2 đêm liên tiếp. */
  tempHigh: { deltaC: 0.5, nights: 2 },
  /** `illness_signs`: ít nhất 2 trong 4 dấu hiệu trên cùng một ngày (dấu hiệu tính theo ngày, không cần đủ chuỗi). */
  illnessSigns: { minSigns: 2 },
  /** `rhr_very_high`: rhr ≥ μ + 10 trong 3 ngày liên tiếp, khuyên đi khám. */
  rhrVeryHigh: { deltaBpm: 10, days: 3 },
  /** `spo2_low`: SpO2 khi ngủ < 90% trong 2 đêm liên tiếp, khuyên đi khám. */
  spo2Low: { belowPct: 90, nights: 2 },
} as const;

/** Dải nền và lịch sử cảnh báo lệch nền theo khoảng ngày (Spec §2.2, §9) cho màn Hồi phục. */
export const BASELINE_DEVIATION = {
  /** Khoảng ngày dài nhất một lần tính, tính cả hai đầu. */
  maxRangeDays: 90,
} as const;

/**
 * Căng thẳng (Spec §16), bước 2 phút. Ngưỡng vận động từng trùng ngưỡng TRIMP (§6.2) và nay tạm giữ 0,30 riêng (xem
 * `activityMinReserve`). Ngưỡng dải 25 · 50 · 75 nằm ở `stressBandOf` của `@kinetiq/contracts`.
 */
export const STRESS = {
  stepMinutes: 2,
  /** hr_s(t) = trung vị các mẫu trong 5 bước quanh t (10 phút). */
  smoothingSteps: 5,
  /** S = 100 × clamp((x − x0) / (x1 − x0), 0, 1). */
  x0: 0.04,
  x1: 0.26,
  /**
   * x ≥ ngưỡng này là "vận động", không tính Căng thẳng. Tạm giữ 0,30 dù ngưỡng TRIMP của Strain đã hạ
   * xuống 0,20 từ 1.2.0 (Spec §16.1, §17.1): mẫu x trong [0,20; 0,30) vừa vào Strain vừa vào Căng thẳng.
   */
  activityMinReserve: 0.3,
  /** Loại mẫu trong hoạt động và tới hết số phút này sau khi hoạt động kết thúc (tính cả phút cuối). */
  postActivityMinutes: 30,
  /** `stress.max` là trung bình trượt lớn nhất trên cửa sổ này. */
  maxWindowMinutes: 30,
} as const;

/** Năng lượng (Spec §17), cùng bước 2 phút với Căng thẳng; đơn vị điểm/giờ. */
export const ENERGY = {
  /** nạp_ngủ = (80 / nhu cầu ngủ giờ) × (0,5 + 0,5 × R/100). */
  sleepChargeForFullNeed: 80,
  sleepChargeRecoveryBase: 0.5,
  /** R khi chưa có Hồi phục hoặc giấc ngủ chính không hợp lệ. */
  defaultRecovery: 50,
  napFactor: 0.5,
  /** Nghỉ: S ở dải Nghỉ liên tục ít nhất `restMinMinutes` phút thì nạp 1,5 điểm/giờ. */
  restChargePerHour: 1.5,
  restMinMinutes: 20,
  /** Rút: d0 nền, d1 theo S/100, d2 theo x. */
  drainBasePerHour: 2.0,
  drainStressPerHour: 4.0,
  drainActivityPerHour: 20,
  floor: 5,
  ceiling: 100,
  /** Ngày đầu có dữ liệu và sau khi đặt lại. */
  initial: 50,
  calibrationDays: 3,
  /** Không có mẫu nhịp tim quá số phút này liên tục thì đặt lại E = 50 và hiệu chỉnh lại. */
  resetGapMinutes: 24 * 60,
  /** `energy.series` lấy mẫu mỗi số phút này. */
  seriesEveryMinutes: 10,
} as const;

/** Sai số cho phép khi so test vector (Spec §13). */
export const TEST_TOLERANCE = { recovery: 0.5, strain: 0.05, minutes: 1 } as const;
