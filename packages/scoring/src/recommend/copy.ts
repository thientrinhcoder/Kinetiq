// Mẫu câu tiếng Việt cố định của khuyến nghị (Spec §10) và định dạng số kiểu Việt Nam
// (`10,5`, `2.550 ml`, `14:45`, `7g30p`, `58 → 49 ms`). Không sinh câu từ nguồn khác: trợ lý AI chỉ viết lời từ `facts`.
import type { RecommendationDriver } from "@kinetiq/contracts";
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
  green: (sport: string | null) => {
    const name = sportName(sport);
    return `Vùng 4–5 ${name === null ? "theo môn quen" : `môn ${name}`} hoặc sức mạnh nặng`;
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
 * Mục tiêu phút cường độ tuần của Garmin (§10.5). `sessions` là kế hoạch buổi vùng 2 bù phần thiếu, `null` khi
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
  intensityGoal: "Chưa có mục tiêu phút cường độ tuần của Garmin hoặc thiếu số phút của một ngày trong tuần",
};
