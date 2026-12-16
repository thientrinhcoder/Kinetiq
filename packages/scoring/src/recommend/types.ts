// Đầu vào và chữ ký của `recommend()` (Spec §10). Hàm thuần, không I/O: cùng đầu vào cho cùng kết quả.
// Kết quả là `Recommendation` của `@kinetiq/contracts`; câu tiếng Việt dựng theo mẫu cố định từ `facts`.
import type { EnergyDay, HrZoneMinutes, Recommendation, RecoveryZone, StressDay, TrainingChecklist, TrainingGoal } from "@kinetiq/contracts";
import type { BaselineStats, LoadBand } from "../types.js";

/** Một điểm của chuỗi ba ngày gần nhất cho cảnh báo §9; `null` khi ngày đó thiếu số đo. */
export interface RecommendDailyReading {
  /** Ngày `YYYY-MM-DD` giờ Việt Nam. */
  date: string;
  /** HRV đêm, ms. */
  hrvMs: number | null;
  /** Nhịp tim nghỉ, bpm. */
  restingHrBpm: number | null;
  /** Nhịp thở khi ngủ, nhịp/phút. */
  respirationBrpm: number | null;
  /** SpO2 trung bình khi ngủ, % (`daily_metrics.spo2_sleep_avg_pct`); vắng hoặc `null` khi thiếu số đo. */
  spo2SleepAvgPct?: number | null;
}

export interface RecommendInput {
  /** Ngày đang khuyến nghị, `YYYY-MM-DD` giờ Việt Nam. */
  date: string;

  /** Hồi phục của ngày: điểm (số thực, làm tròn khi xếp dải) và dải; `null` khi chưa có điểm. */
  recovery: { value: number; zone: RecoveryZone } | null;
  /** Giấc ngủ của ngày, 0–100; `null` khi chưa có. */
  sleepScore: number | null;

  /** z HRV (theo ln HRV) của ngày; `null` khi thiếu số đo hoặc nền đang học. */
  hrvZ: number | null;
  /** Nền 28 ngày (μ, σ) của nhịp tim nghỉ và nhịp thở, và của ln HRV. */
  baselines: { lnHrv: BaselineStats; restingHr: BaselineStats; respiration: BaselineStats };
  /** Số đo của 3 ngày gần nhất, cũ trước, ngày đang xét ở cuối; dùng cho chuỗi cảnh báo §9 (kể cả SpO2 hai đêm cuối). */
  recentReadings: readonly RecommendDailyReading[];
  /** Ngày đang xét có từ 2 dấu hiệu sắp ốm trở lên (`illnessSignsForDay`). */
  illnessSigns: boolean;
  /**
   * Nhật ký của ngày đang xét có mục "Ốm / mệt". Cùng mức ưu tiên với dấu hiệu sắp ốm (§10.1 mục 2): driver `illness`,
   * nghỉ hoàn toàn, Strain mục tiêu ≤ 8 (§10.2). Vắng thì coi như không ghi ốm.
   */
  sickJournal?: boolean;

  /** Strain của 7 ngày gần nhất, cũ trước, ngày đang xét ở cuối; `null` khi ngày đó chưa có điểm. */
  strainLast7Days: readonly (number | null)[];
  /** Tải 7/28 ngày; `null` khi chưa có tải. */
  load: { acwr: number; band: LoadBand } | null;
  /** Strain mục tiêu của ngày; `null` khi không có Hồi phục. */
  target: { min: number; max: number; cap: number | null } | null;

  /** Nhu cầu ngủ tối nay, phút. */
  sleepNeedMin: number | null;
  /** Nợ ngủ, phút. */
  sleepDebtMin: number | null;
  /** Độ đều giấc ngủ 0–100; `null` khi chưa đủ đêm. */
  sleepConsistency: number | null;
  /** Giờ nên đi ngủ `HH:mm` giờ Việt Nam; `null` khi chưa đủ dữ liệu. */
  bedtime: string | null;

  /**
   * Phút cường độ của tuần Thứ Hai–Chủ nhật chứa `date`, tính tới hết `date`: `doneMin` = round(Σ giây vùng 2–5 của
   * các buổi tập / 60); `goalMin` là mục tiêu trong hồ sơ (chưa đặt thì 150); `zones` là phút từng vùng của cùng các
   * buổi. `null` thì bỏ luật §10.5 và ghi `facts.skipped`.
   */
  intensityWeek: { weekStart: string; goalMin: number; doneMin: number; zones?: HrZoneMinutes } | null;
  /** Mục tiêu thể lực trong hồ sơ; vắng thì `maintain`. Quyết định vùng tim ở dải xanh (`facts.zoneGuidance`). */
  trainingGoal?: TrainingGoal;
  /**
   * Bảng kiểm liều tập của tuần chứa `date`, tính tới hết `date` (`trainingChecklist`), cùng mục tiêu với `trainingGoal`.
   * Vắng hoặc `null` thì Biohacking chọn vùng theo phân bố như các mục tiêu khác và `facts.checklist` là `null`.
   */
  checklist?: TrainingChecklist | null;
  /** Hôm qua có buổi ≥ 10 phút vùng 4–5 (`hadHardSessionOn`): chưa kê 4 × 4 hôm nay. Vắng thì coi như không. */
  hardSessionYesterday?: boolean;

  /** Cân nặng, kg; `null` thì bỏ dòng nước và ghi vào `facts.skipped`. */
  weightKg: number | null;
  /** Số giờ vận động trong ngày. */
  exerciseHoursToday: number;
  /** Môn tập nhiều nhất trong 28 ngày; `null` khi chưa có hoạt động. */
  topSport28d: string | null;

  /**
   * Căng thẳng tự tính theo ngày (`derived_days`), mọi thứ tự; nên phủ 35 ngày trước `date` (nền 28 ngày
   * của hôm qua và 7 ngày gần nhất). Vắng (`undefined`) thì bỏ cả hai luật §10.6 như trước E5; mảng rỗng
   * thì bỏ luật thở và ghi lý do.
   */
  stressDays?: readonly RecommendStressDay[];
  /** Năng lượng tự tính của ngày `date` (tới lần đồng bộ cuối); `null` khi chưa có. */
  energyToday?: RecommendEnergyDay | null;
}

/** Phần của `StressDay` mà luật thở chậm đọc. */
export type RecommendStressDay = Pick<StressDay, "date" | "avg" | "durations" | "series">;

/** Phần của `EnergyDay` mà luật Năng lượng 14:00 đọc. */
export type RecommendEnergyDay = Pick<EnergyDay, "date" | "series">;

export type RecommendFn = (input: RecommendInput) => Recommendation;
