// Mẫu câu tiếng Việt cố định của khuyến nghị (Spec §10) và định dạng số kiểu Việt Nam
// (`10,5`, `2.550 ml`, `14:45`, `7g30p`, `58 → 49 ms`). Không sinh câu từ nguồn khác: trợ lý AI chỉ viết lời từ `facts`.
import type {
  RecommendationDriver,
  TrainingChecklist,
  TrainingChecklistCode,
  TrainingGoal,
  Vo2Trend,
  ZoneGuidance,
} from "@kinetiq/contracts";
import { ALERTS } from "../params/v1.js";
import { RECOMMEND } from "./params.js";

const { recovery, sleep } = RECOMMEND;

/** Số một chữ số thập phân, dấu phẩy: `10,5`. */
export const fmt1 = (v: number): string => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");

/** Số nguyên có dấu chấm nghìn: `2.550`. */
export const fmtInt = (v: number): string => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** Thời lượng: `45p`, `7g30p`, `8g00p`. */
export function fmtDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h === 0 ? `${m}p` : `${h}g${String(m).padStart(2, "0")}p`;
}

/** Chuỗi số: `58 → 52 → 49`; nhịp thở một chữ số thập phân, còn lại số nguyên. */
export const fmtSeries = (values: readonly number[], decimals: 0 | 1): string =>
  values.map((v) => (decimals === 1 ? fmt1(v) : fmtInt(v))).join(" → ");

export const HEADLINES: Record<RecommendationDriver, string> = {
  illness: "Có dấu hiệu sắp ốm: nên nghỉ hôm nay",
  hrv_low_streak: "HRV thấp 3 ngày: ưu tiên giãn cơ",
  rhr_high_streak: "Nhịp nghỉ cao 3 ngày: tập nhẹ thôi",
  resp_high: "Nhịp thở cao 2 đêm: nên tập nhẹ",
  strain_streak: "Strain cao liên tiếp: chèn ngày nhẹ",
  recovery_red: "Hồi phục thấp: ưu tiên hồi phục",
  recovery_yellow: "Hồi phục vừa: tập nhẹ vùng 2",
  recovery_green_high_load: "Hồi phục tốt, tải cao: tập vùng 2",
  recovery_green: "Hồi phục tốt: tập vừa đến cao",
  none: "Chưa đủ dữ liệu để gợi ý",
};

/**
 * Tiêu đề của driver `illness` khi lý do là nhật ký ghi "Ốm / mệt" (dù có dấu hiệu sắp ốm hay không). Không nói
 * "hôm nay" vì Today xem được cả ngày cũ (`?date=`).
 */
export const JOURNAL_SICK_HEADLINE = "Bạn ghi ốm / mệt trong nhật ký: nên nghỉ";

/**
 * Tiêu đề khi có mã khuyên đi khám (Spec §9): ưu tiên cao nhất (§10.1 mục 1), mã đứng đầu (`spo2_low` trước
 * `rhr_very_high`) quyết định câu. Chỉ nói "nên kiểm tra với bác sĩ", không nêu bệnh.
 */
export const SEE_DOCTOR_HEADLINES = {
  spo2_low: "Nên kiểm tra SpO2 với bác sĩ",
  rhr_very_high: "Nên kiểm tra nhịp tim nghỉ với bác sĩ",
} as const;

/** Tên môn tiếng Việt cho môn hợp với buổi vùng 4–5 hoặc vùng 2 dài; môn khác không nêu tên. */
const SPORT_NAMES: Record<string, string> = {
  running: "chạy bộ",
  cycling: "đạp xe",
  swimming: "bơi",
  rowing: "chèo thuyền",
  hiking: "leo núi",
};
export const sportName = (sport: string | null): string | null => (sport === null ? null : (SPORT_NAMES[sport] ?? null));

// Strain mục tiêu không nằm trong câu: thẻ hiện riêng từ `Recommendation.targetStrain`.
export const TRAINING = {
  illness: () => "Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn",
  red: () => `Đi bộ 30 phút vùng 1, giãn cơ ${recovery.stretchMin} phút`,
  yellow: () => "Vùng 2, 30–45 phút, hoặc sức mạnh nhẹ",
  /**
   * Dải xanh: theo vùng `zoneGuidance.focusZone` (mặc định vùng 4 như trước khi có mục tiêu thể lực). Vùng 2 của
   * Biohacking là buổi 45–60 phút; Tăng cường với tải thấp (`build_load`) là buổi 75–90 phút.
   */
  green: (sport: string | null, focusZone: number = 4, guidance?: Pick<ZoneGuidance, "goal" | "reason"> | null) => {
    const name = sportName(sport);
    const { count, workMin, restMin } = RECOMMEND.zoneGuidance.intervals;
    switch (focusZone) {
      case 1:
      case 2: {
        if (guidance?.reason === "build_load") {
          const { min, max } = RECOMMEND.zoneGuidance.buildLoadSessionMin;
          return `Vùng 2 dài ${min}–${max} phút để kéo tải tập lên dần`;
        }
        if (guidance?.goal === "biohack") {
          const { min, max } = RECOMMEND.checklist.zone2SessionMin;
          return `Vùng 2 liên tục ${min}–${max} phút để xây nền hiếu khí`;
        }
        return "Vùng 2 dài 60–75 phút để xây nền hiếu khí";
      }
      case 3:
        return `Vùng 3 tempo 30–45 phút ${name === null ? "theo môn quen" : `môn ${name}`}`;
      case 5:
        return `Vùng 5: ${count} hiệp × ${workMin} phút, nghỉ ${restMin} phút giữa hiệp`;
      default:
        return `Vùng 4 ${name === null ? "theo môn quen" : `môn ${name}`} hoặc sức mạnh nặng`;
    }
  },
  greenHighLoad: () => "Vùng 2 dài thay vì cường độ cao",
  strainStreak: () => "Chèn ngày nhẹ, vùng 1–2 hoặc giãn cơ",
};

export const SLEEP_ITEMS = {
  bedtime: (bedtime: string, needMin: number | null) =>
    needMin === null ? `Đi ngủ lúc ${bedtime}` : `Đi ngủ lúc ${bedtime} để đủ ${fmtDuration(needMin)}`,
  debt: (debtMin: number) =>
    `Nợ ngủ ${fmtDuration(debtMin)}: lên giường sớm hơn ${sleep.earlierMin} phút trong ${sleep.nights} đêm tới`,
  consistency: (score: number) =>
    `Độ đều giấc ngủ ${fmtInt(score)}/100, lệch trung bình khoảng ${fmtInt(((100 - score) * sleep.scaleMinutes) / 100)} phút: giữ giờ dậy cố định`,
  learning: "Đeo đồng hồ khi ngủ để Kinetiq học cơ thể bạn",
};

export const RECOVERY_ITEMS = {
  hrvLow: (series: readonly number[]) =>
    `HRV đêm ${fmtSeries(series, 0)} ms: giãn cơ ${recovery.stretchMin} phút, không tập cường độ cao`,
  rhrHigh: (series: readonly number[]) => `Nhịp tim nghỉ ${fmtSeries(series, 0)} bpm: giữ buổi tập nhẹ`,
  respHigh: (series: readonly number[]) => `Nhịp thở khi ngủ ${fmtSeries(series, 1)} nhịp/phút: giữ buổi tập nhẹ`,
  rhrVeryHigh: (series: readonly number[]) =>
    `Nhịp tim nghỉ ${fmtSeries(series, 0)} bpm, cao hơn nền từ ${ALERTS.rhrVeryHigh.deltaBpm} bpm: nên kiểm tra với bác sĩ`,
  spo2Low: (series: readonly number[]) =>
    `SpO2 khi ngủ ${fmtSeries(series, 0)}%, dưới ${ALERTS.spo2Low.belowPct}%: nên kiểm tra với bác sĩ`,
  nap: `Ngủ trưa ${recovery.napMin} phút trước ${recovery.napBeforeHour}:00 để bù giấc ngủ`,
};

export const nutritionItem = (waterMl: number | null): string | null =>
  waterMl === null ? null : `Uống khoảng ${fmtInt(waterMl)} ml nước`;

/**
 * Mục tiêu phút cường độ tuần (§10.5): phút ở vùng 2–5 của buổi tập, mục tiêu trong hồ sơ (mặc định 150). `sessions` là kế hoạch buổi vùng 2 bù phần thiếu, `null` khi
 * không bù được trong số ngày còn lại; `holdBack` là hôm nay chưa nên bù cường độ (dải đỏ, ốm, cảnh báo, chuỗi Strain cao).
 */
export function intensityGoalItem(
  remainingMin: number,
  goalMin: number,
  plan: { holdBack: true } | { holdBack: false; sessions: { count: number; minutes: number } | null },
): string {
  const lead = `Còn thiếu ${fmtInt(remainingMin)} phút cường độ để đạt ${fmtInt(goalMin)} phút tuần này`;
  if (plan.holdBack) return `${lead}; hôm nay chưa nên bù cường độ`;
  if (plan.sessions === null) return lead;
  return `${lead}: thêm ${plan.sessions.count} buổi vùng 2 × ${plan.sessions.minutes} phút`;
}

/** §10.6: thở chậm, nghỉ khi Năng lượng thấp; câu đầu thay cho dải xanh khi Năng lượng 14:00 thấp. */
export const STRESS_ENERGY_ITEMS = {
  breathing: (clock: string) =>
    `Thở chậm ${RECOMMEND.stress.minutes} phút, khoảng ${RECOMMEND.stress.breathsPerMin} nhịp/phút, lúc ${clock}`,
  rest: (level: number) =>
    `Năng lượng lúc 14:00 còn ${fmtInt(level)}: nghỉ ${RECOMMEND.energy.restMin}–${RECOMMEND.energy.restMax} phút`,
  lowEnergyTraining: "Vùng 1–2 nhẹ, không tập cường độ cao hôm nay",
  lowEnergyHeadline: "Năng lượng thấp: hôm nay tập nhẹ",
};

export const SKIPPED_REASONS = {
  recoveryZone: "Chưa có điểm Hồi phục",
  stressEnergy: "Chưa có điểm Căng thẳng và Năng lượng",
  stressYesterday: "Chưa có Căng thẳng hôm qua",
  stressBaseline: "Chưa đủ 7 ngày để có nền Căng thẳng",
  energyAt1400: "Chưa có Năng lượng lúc 14:00",
  journalHabits: "Chưa có nhật ký",
  weight: "Chưa có cân nặng",
  bedtime: "Chưa có giờ nên đi ngủ",
  sleepDebt: "Chưa có nợ ngủ",
  sleepConsistency: "Chưa đủ đêm để tính độ đều giấc ngủ",
  load: "Chưa có tải 7/28 ngày",
  target: "Chưa có Strain mục tiêu",
  sleepScore: "Chưa có điểm Giấc ngủ",
  intensityGoal: "Chưa có phút cường độ của tuần",
};

/** Tên mục tiêu thể lực hiển thị. */
export const TRAINING_GOAL_LABELS: Record<TrainingGoal, string> = {
  maintain: "Duy trì",
  improve: "Tăng cường",
  biohack: "Biohacking",
};

/** Tên mục bảng kiểm liều tập tuần, ví dụ dòng `Vùng 2: 54/180 phút`. */
export const TRAINING_CHECKLIST_LABELS: Record<TrainingChecklistCode, string> = {
  intensity_minutes: "Phút cường độ",
  zone2_minutes: "Vùng 2",
  zone2_long_sessions: "Buổi vùng 2 dài",
  vo2max_sessions: "Buổi VO2max",
  strength_sessions: "Buổi sức mạnh",
  hard_late_sessions: "Buổi nặng sát giờ ngủ",
};

/** Xu hướng VO2 max 28 ngày; `unknown` thì không nêu xu hướng. */
export const VO2_TREND_LABELS: Record<Vo2Trend, string | null> = {
  up: "đang tăng",
  flat: "ổn định",
  down: "đang giảm",
  unknown: null,
};

/** Câu tự kiểm cường độ của buổi vùng 2 (Biohacking). */
export const ZONE2_TALK_TEST = "Nói chuyện được thành câu, thở bằng mũi";

/**
 * Giờ nên kết thúc buổi 4 × 4: giờ nên đi ngủ trừ 3 giờ (Stutz 2019; Frimpong 2021), `HH:mm`. Ví dụ giờ đi ngủ 22:30 →
 * `Kết thúc trước 19:30 để không ảnh hưởng giấc ngủ`. Giờ đi ngủ sau nửa đêm (00:30) quay về tối hôm trước (21:30).
 */
export function finishBeforeLine(bedtime: string): string {
  const minutes = Number(bedtime.slice(0, 2)) * 60 + Number(bedtime.slice(3, 5));
  const end = (((minutes - RECOMMEND.checklist.hardLate.beforeSleepHours * 60) % 1440) + 1440) % 1440;
  const clock = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
  return `Kết thúc trước ${clock} để không ảnh hưởng giấc ngủ`;
}

/** Nhắc buổi sức mạnh còn thiếu của tuần: `Tuần này còn thiếu 1 buổi sức mạnh`. */
export const strengthReminderLine = (missing: number): string => `Tuần này còn thiếu ${fmtInt(missing)} buổi sức mạnh`;

/** Tên nhóm vùng tim: nền vùng 1–2, tempo vùng 3, cường độ cao vùng 4–5. */
const GROUP_LABELS = { easy: "vùng 1–2", tempo: "vùng 3", hard: "vùng 4–5" } as const;
/**
 * Tên nhóm vùng trong tin tổng kết tuần, cùng cách gọi với dòng `Theo vùng tim: Z1 …`; số vùng dính chữ `Z` nên không
 * bị đọc thành số đo (mọi số trong tin phải có trong tổng kết).
 */
const GROUP_LABELS_SHORT = { easy: "Z1–Z2", tempo: "Z3", hard: "Z4–Z5" } as const;

/** Nhóm vùng ứng với lý do thiếu; `null` với lý do khác. */
const deficitGroup = (reason: ZoneGuidance["reason"]): keyof typeof GROUP_LABELS | null =>
  reason === "base_deficit" ? "easy" : reason === "tempo_deficit" ? "tempo" : reason === "hard_deficit" ? "hard" : null;

/** Việc nên tập cho vùng `focusZone`: `vùng 2`, hay buổi 4 × 4 phút vùng 5. */
function focusText(focusZone: number): string {
  const { count, workMin } = RECOMMEND.zoneGuidance.intervals;
  return focusZone === 5 ? `${count} × ${workMin} phút vùng 5` : `vùng ${focusZone}`;
}

/**
 * Phần so sánh với mục tiêu; `null` khi không có lý do thiếu. Nhóm có tỷ lệ dưới mục tiêu: `vùng 3 tuần này 6%, cần 20%`.
 * Nhóm đã đủ tỷ lệ nhưng thiếu phút (đầu tuần, tập ít): `vùng 1–2 chưa đủ 75% số phút mục tiêu tuần`, vì phút mục tiêu
 * của nhóm tính trên mục tiêu phút tuần.
 */
function deficitText(g: ZoneGuidance, labels: Record<keyof typeof GROUP_LABELS, string> = GROUP_LABELS): string | null {
  const group = deficitGroup(g.reason);
  if (group === null) return null;
  const target = g.targetPct[group];
  const actual = g.actualPct === null ? 0 : g.actualPct[group];
  if (actual < target) return `${labels[group]} tuần này ${fmtInt(actual)}%, cần ${fmtInt(target)}%`;
  return `${labels[group]} chưa đủ ${fmtInt(target)}% số phút mục tiêu tuần`;
}

/** Bảng kiểm Biohacking dùng cho câu vùng tim; `null` với mục tiêu khác hay khi chưa có bảng kiểm. */
const biohackChecklist = (g: ZoneGuidance, checklist: TrainingChecklist | null | undefined): TrainingChecklist | null =>
  g.goal === "biohack" && checklist != null && checklist.goal === "biohack" ? checklist : null;

/** `54/180 phút` hay `0/3` của một mục bảng kiểm. */
function checklistCount(checklist: TrainingChecklist, code: TrainingChecklistCode): string {
  const item = checklist.items.find((i) => i.code === code);
  if (item === undefined) return "";
  return `${fmtInt(item.done)}/${fmtInt(item.target)}${item.unit === "min" ? " phút" : ""}`;
}

/**
 * Dòng vùng tim theo mục tiêu thể lực của bản sáng, ví dụ `Mục tiêu Duy trì: vùng 1–2 tuần này 60%, cần 75%; hôm nay
 * ưu tiên vùng 2`. Biohacking có bảng kiểm thì nói theo liều tập: `Mục tiêu Biohacking: vùng 2 tuần này 54/180 phút, buổi
 * vùng 2 dài 0/3; hôm nay ưu tiên vùng 2`. `null` khi lý do là an toàn (ốm, cảnh báo, dải đỏ, tải cao): dòng kê bài đã
 * nói việc cần làm.
 */
export function zoneGuidanceTodayLine(g: ZoneGuidance, checklist?: TrainingChecklist | null): string | null {
  const lead = `Mục tiêu ${TRAINING_GOAL_LABELS[g.goal]}`;
  const bio = biohackChecklist(g, checklist);
  switch (g.reason) {
    case "recovery":
    case "load_high":
      return null;
    case "yellow":
      return `${lead}: hồi phục vừa nên giữ vùng 2, để buổi nặng cho ngày xanh`;
    case "vo2max_due": {
      const { count, workMin } = RECOMMEND.zoneGuidance.intervals;
      return `${lead}: tuần này chưa có buổi VO2max; hôm nay ${count} × ${workMin} phút vùng 5`;
    }
    case "build_load":
      return `${lead}: tải tập đang giảm, buổi vùng 2 dài hơn để kéo tải lên`;
    case "balanced":
      if (bio !== null) return `${lead}: đã đủ liều vùng 2 và VO2max tuần này, giữ buổi vùng 2 duy trì`;
      return `${lead}: phân bố vùng tim tuần này đã cân đối, giữ vùng 2`;
    case "base_deficit":
      if (bio !== null) {
        return `${lead}: vùng 2 tuần này ${checklistCount(bio, "zone2_minutes")}, buổi vùng 2 dài ${checklistCount(bio, "zone2_long_sessions")}; hôm nay ưu tiên vùng 2`;
      }
      if (g.actualPct === null) return `${lead}: tuần này chưa có phút tập, bắt đầu bằng vùng 2`;
      return `${lead}: ${deficitText(g)}; hôm nay ưu tiên ${focusText(g.focusZone)}`;
    default: {
      if (g.actualPct === null) return `${lead}: tuần này chưa có phút tập, bắt đầu bằng vùng 2`;
      return `${lead}: ${deficitText(g)}; hôm nay ưu tiên ${focusText(g.focusZone)}`;
    }
  }
}

/**
 * Câu khuyên vùng tim cho tuần sau của tổng kết tuần, ví dụ `Tuần sau (mục tiêu Duy trì): thêm buổi Z3; Z3 tuần này
 * 12%, cần 20%`. Vùng viết dạng `Z3` như dòng phút theo vùng của tin; số phần trăm lấy từ `zoneGuidance` đã lưu.
 */
export function zoneGuidanceNextWeekLine(g: ZoneGuidance, checklist?: TrainingChecklist | null): string {
  const lead = `Tuần sau (mục tiêu ${TRAINING_GOAL_LABELS[g.goal]})`;
  const bio = biohackChecklist(g, checklist);
  switch (g.reason) {
    case "recovery":
    case "load_high":
    case "yellow":
      return `${lead}: ưu tiên Z1–Z2 để hồi phục`;
    case "vo2max_due":
      return `${lead}: thêm buổi hiệp ngắn Z5, tuần này chưa có buổi VO2max`;
    case "build_load":
      return `${lead}: tăng dần thời lượng buổi Z2 để kéo tải lên`;
    case "balanced":
      if (bio !== null) return `${lead}: giữ liều tập như tuần này`;
      return `${lead}: giữ phân bố vùng tim như tuần này`;
    case "base_deficit":
      if (bio !== null) return `${lead}: thêm buổi Z2 dài liên tục`;
      if (g.actualPct === null) return `${lead}: bắt đầu bằng các buổi Z2`;
      return `${lead}: thêm buổi Z2; ${deficitText(g, GROUP_LABELS_SHORT)}`;
    default: {
      if (g.actualPct === null) return `${lead}: bắt đầu bằng các buổi Z2`;
      const focus = g.focusZone === 5 ? "hiệp ngắn Z5" : `Z${g.focusZone}`;
      return `${lead}: thêm buổi ${focus}; ${deficitText(g, GROUP_LABELS_SHORT)}`;
    }
  }
}
