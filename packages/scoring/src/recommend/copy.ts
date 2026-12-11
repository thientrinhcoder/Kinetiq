// Mẫu câu tiếng Việt cố định của khuyến nghị (Spec §10) và định dạng số kiểu Việt Nam
// (`10,5`, `2.550 ml`, `14:45`, `7g30p`, `58 → 49 ms`). Không sinh câu từ nguồn khác: trợ lý AI chỉ viết lời từ `facts`.
import type { RecommendationDriver } from "@kinetiq/contracts";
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

/** Tên môn tiếng Việt cho môn hợp với buổi vùng 4–5 hoặc vùng 2 dài; môn khác không nêu tên. */
const SPORT_NAMES: Record<string, string> = {
  running: "chạy bộ",
  cycling: "đạp xe",
  swimming: "bơi",
  rowing: "chèo thuyền",
  hiking: "leo núi",
};
export const sportName = (sport: string | null): string | null => (sport === null ? null : (SPORT_NAMES[sport] ?? null));

const maxStrain = (max: number) => `Strain tối đa ${fmt1(max)}`;
const rangeStrain = (r: { min: number | null; max: number }) =>
  r.min === null ? maxStrain(r.max) : `Strain ${fmt1(r.min)}–${fmt1(r.max)}`;

type Target = { min: number | null; max: number } | null;
const withStrain = (text: string, target: Target) => (target === null ? text : `${text} · ${rangeStrain(target)}`);

export const TRAINING = {
  illness: (t: Target) => withStrain("Nghỉ hoàn toàn, đi bộ nhẹ nếu muốn", t),
  red: (t: Target) => withStrain(`Đi bộ 30 phút vùng 1, giãn cơ ${recovery.stretchMin} phút`, t),
  yellow: (t: Target) => withStrain("Vùng 2, 30–45 phút, hoặc sức mạnh nhẹ", t),
  green: (t: Target, sport: string | null) => {
    const name = sportName(sport);
    return withStrain(`Vùng 4–5 ${name === null ? "theo môn quen" : `môn ${name}`} hoặc sức mạnh nặng`, t);
  },
  greenHighLoad: (t: Target) => withStrain("Vùng 2 dài thay vì cường độ cao", t),
  strainStreak: (t: Target) => withStrain("Chèn ngày nhẹ, vùng 1–2 hoặc giãn cơ", t),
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
  nap: `Ngủ trưa ${recovery.napMin} phút trước ${recovery.napBeforeHour}:00 để bù giấc ngủ`,
};

export function nutritionItem(parts: { caffeineCutoff: string | null; dinnerCutoff: string | null; waterMl: number | null }): string | null {
  const out: string[] = [];
  if (parts.caffeineCutoff !== null) out.push(`Hạn cà phê ${parts.caffeineCutoff}`);
  if (parts.dinnerCutoff !== null) out.push(`Hạn ăn tối ${parts.dinnerCutoff}`);
  if (parts.waterMl !== null) out.push(`Uống khoảng ${fmtInt(parts.waterMl)} ml nước`);
  return out.length === 0 ? null : out.join(" · ");
}

export const SKIPPED_REASONS = {
  recoveryZone: "Chưa có điểm Hồi phục",
  stressEnergy: "Chưa có điểm Căng thẳng và Năng lượng",
  journalHabits: "Chưa có nhật ký",
  weight: "Chưa có cân nặng",
  bedtime: "Chưa có giờ nên đi ngủ",
  sleepDebt: "Chưa có nợ ngủ",
  sleepConsistency: "Chưa đủ đêm để tính độ đều giấc ngủ",
  load: "Chưa có tải 7/28 ngày",
  target: "Chưa có Strain mục tiêu",
  sleepScore: "Chưa có điểm Giấc ngủ",
};
