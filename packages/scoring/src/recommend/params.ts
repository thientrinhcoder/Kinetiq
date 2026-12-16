// Ngưỡng của lớp luật khuyến nghị (Spec §10). Ngưỡng đã có ở `params/v1.ts` (trần Strain mục tiêu, ACWR)
// được dùng lại từ đó; chỉ khai báo ở đây những con số riêng của §10.
import { LOAD, SLEEP, TARGET_STRAIN } from "../params/v1.js";

export const RECOMMEND = {
  /** §10.2: từ `minDays` ngày liên tiếp Strain ≥ `strain` thì chèn ngày nhẹ, Strain mục tiêu ≤ `cap`. */
  strainStreak: { strain: 14, minDays: 2, cap: 12 },
  /** §10.2: trần Strain mục tiêu của ốm/cảnh báo và dải đỏ, lấy từ §6.5. */
  caps: { sickOrAlert: TARGET_STRAIN.caps.sickOrIllnessSigns, red: TARGET_STRAIN.caps.redBand },
  /** §10.2: xanh với ACWR > ngưỡng này thì chuyển sang vùng 2 dài. */
  acwrHigh: LOAD.bands.optimalMax,
  /** §10.3: nợ ngủ > `debtAboveMin` phút thì lên giường sớm `earlierMin` phút trong `nights` đêm; độ đều < `consistencyBelow`. */
  sleep: { debtAboveMin: 60, earlierMin: 30, nights: 3, consistencyBelow: 70, scaleMinutes: SLEEP.consistency.scaleMinutes },
  /** §10.4: giãn cơ khi `hrv_low_streak`; ngủ trưa khi dải đỏ do giấc ngủ. */
  recovery: { stretchMin: 15, napMin: 20, napBeforeHour: 15 },
  /** §10.5. */
  nutrition: { waterMlPerKg: 30, waterMlPerExerciseHour: 600 },
  /**
   * §10.5 mục tiêu phút cường độ tuần: buổi bù vùng 2 dài tối đa `maxSessionMin` phút (không ngắn hơn
   * `minSessionMin`), mỗi ngày còn lại của tuần (kể cả hôm nay) tối đa một buổi.
   */
  intensityGoal: { maxSessionMin: 60, minSessionMin: 20, roundToMin: 5 },
  /**
   * §10.6 Căng thẳng: bật khi hôm qua ≥ μ + `sigmas`·σ (nền 28 ngày §2.2) của Căng thẳng TB hoặc của tỷ lệ
   * dải Cao; thở chậm `minutes` phút, khoảng `breathsPerMin` nhịp/phút, vào khung 1 giờ có Căng thẳng TB
   * cao nhất `lookbackDays` ngày gần nhất trong `[windowFromHour, windowToHour)`; chưa đủ ngày thì
   * `defaultClock`. Đặc tả không ghi sàn σ cho hai chỉ số này: `sigmaFloor` chặn σ = 0 khi nhiều ngày
   * bằng nhau (ví dụ tỷ lệ dải Cao 0% nhiều ngày), cùng cách §2.2 áp sàn cho chỉ số khác.
   */
  stress: {
    sigmas: 1,
    sigmaFloor: { avg: 2, highPct: 1 },
    minutes: 5,
    breathsPerMin: 6,
    lookbackDays: 7,
    windowFromHour: 8,
    windowToHour: 20,
    defaultClock: "15:00",
  },
  /** §10.6 Năng lượng: E lúc `atMinute` (14:00) dưới `lowBelow` thì nghỉ `restMin`–`restMax` phút, không tập cường độ cao. */
  energy: { atMinute: 14 * 60, lowBelow: 30, restMin: 10, restMax: 20 },
  /**
   * Phân bố vùng tim mục tiêu theo mục tiêu thể lực (phần trăm phút tập của tuần): `easy` vùng 1–2, `tempo` vùng 3,
   * `hard` vùng 4–5. Duy trì 75/20/5; Tăng cường phân cực 80/5/15 (Seiler); Biohacking cùng tỷ lệ nhưng ưu tiên vùng 2
   * và buổi cường độ cao là 4 × 4 phút vùng 5. Nhóm thiếu nhiều nhất (phút mục tiêu − phút đã tập, phút mục tiêu tính
   * trên max(mục tiêu phút tuần, phút đã tập)) quyết định vùng; mọi nhóm thiếu không quá `balancedToleranceMin` phút
   * thì coi là cân đối.
   */
  zoneGuidance: {
    targets: {
      maintain: { easy: 75, tempo: 20, hard: 5 },
      improve: { easy: 80, tempo: 5, hard: 15 },
      biohack: { easy: 80, tempo: 5, hard: 15 },
    },
    balancedToleranceMin: 10,
    /** Buổi 4 × 4 phút vùng 5 (Biohacking): số hiệp, phút mỗi hiệp, phút nghỉ giữa hiệp, phút khởi động. */
    intervals: { count: 4, workMin: 4, restMin: 3, warmUpMin: 10 },
    /** Tăng cường: dải xanh với ACWR dưới ngưỡng này (dải tải giảm, §7) thì kê buổi vùng 2 dài hơn để kéo tải lên. */
    buildLoadBelowAcwr: LOAD.bands.decreasingBelow,
    /** Buổi vùng 2 kéo tải lên (`build_load`), phút: dài hơn buổi vùng 2 dài thường (60–75). */
    buildLoadSessionMin: { min: 75, max: 90 },
  },
  /**
   * Bảng kiểm liều tập tuần (Spec §10.5a). Biohacking: `zone2Min` phút vùng 2 (San Millán; Attia ~3–4 giờ/tuần), buổi vùng
   * 2 dài ≥ `longSession.minDurationMin` phút có ≥ `longSession.minZone2Share` thời lượng ở vùng 2 (Attia), buổi VO2max có
   * ≥ `vo2maxSession.minZone5Min` phút vùng 5 (Helgerud 2007, 4 × 4), buổi nặng ≥ `hardLate.minHardMin` phút vùng 4–5 kết
   * thúc chưa tới `hardLate.beforeSleepHours` giờ trước giấc ngủ chính (Stutz 2019; Frimpong 2021). Mọi mục tiêu:
   * `strengthSessions` buổi sức mạnh (Momma 2022). Dòng nhắc sức mạnh khi còn ≤ `strengthReminderDaysLeft` ngày trong tuần.
   * Buổi nặng hôm qua (≥ `hardLate.minHardMin` phút vùng 4–5) thì chưa kê 4 × 4 hôm nay. Biohacking kê buổi vùng 2
   * `zone2SessionMin` phút; giờ kết thúc buổi 4 × 4 là giờ nên đi ngủ trừ `hardLate.beforeSleepHours` giờ.
   */
  checklist: {
    zone2Min: 180,
    longSession: { minDurationMin: 45, minZone2Share: 0.5, target: 3 },
    vo2maxSession: { minZone5Min: 10, target: 1 },
    strengthSessions: 2,
    hardLate: { minHardMin: 10, beforeSleepHours: 3, target: 0 },
    /** Giấc ngủ chính bắt đầu quá số giờ này sau khi buổi kết thúc thì không coi là "đêm đó" của buổi. */
    maxSleepGapHours: 24,
    strengthReminderDaysLeft: 3,
    zone2SessionMin: { min: 45, max: 60 },
  },
  /** Độ dài tối đa hiển thị (docs/design/today-screen.md mục 3.3). */
  maxLength: { headline: 36, firstItem: 70 },
} as const;
