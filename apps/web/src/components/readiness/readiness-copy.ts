import type { ReadinessBand, ReadinessKey, ReadinessPart } from "@kinetiq/contracts";
import { formatDuration, formatNumber, formatPercent } from "@/lib/format";

/*
 * Nhãn và câu chữ của thẻ Sẵn sàng tập (Spec §20.2, §20.4). Tên dải và nhãn lời khuyên trùng bảng 20.4; thứ tự và
 * tên thành phần trùng `READINESS_KEYS` của `packages/scoring`.
 */

export type ReadinessTone = "good-solid" | "good" | "fair" | "low";

export interface ReadinessBandInfo {
  /** Tên dải (Spec §20.4). */
  label: string;
  /** Nhãn lời khuyên ngắn cạnh điểm. */
  advice: string;
  tone: ReadinessTone;
  /** Lớp màu chữ của điểm lớn; cùng họ màu với huy hiệu. */
  scoreClass: string;
}

export const READINESS_BANDS: Record<ReadinessBand, ReadinessBandInfo> = {
  very_ready: { label: "Rất sẵn sàng", advice: "Có thể tập nặng", tone: "good-solid", scoreClass: "text-recovery-good" },
  ready: { label: "Sẵn sàng", advice: "Tập vừa sức", tone: "good", scoreClass: "text-recovery-good" },
  moderate: { label: "Vừa phải", advice: "Tập nhẹ", tone: "fair", scoreClass: "text-recovery-fair" },
  low: { label: "Nên nhẹ tay", advice: "Nên nghỉ hoặc vận động rất nhẹ", tone: "low", scoreClass: "text-recovery-low" },
};

/** Màu thanh điểm của một thành phần theo điểm 0–100 (cùng ngưỡng 67 · 34 với Hồi phục). */
export function partBarClass(score: number): string {
  if (score >= 67) return "bg-recovery-good";
  if (score >= 34) return "bg-recovery-fair";
  return "bg-recovery-low";
}

export const READINESS_PART_NAMES: Record<ReadinessKey, string> = {
  recovery: "Hồi phục",
  sleep_score: "Sleep Score Garmin",
  sleep_debt: "Nợ ngủ",
  load: "Tải gần đây",
  recovery_time: "Thời gian hồi phục",
  stress: "Căng thẳng hôm qua",
};

/** Câu "thiếu" cho từng thành phần, khi trọng số được chia lại cho phần còn lại. */
export const READINESS_MISSING_NOTES: Record<ReadinessKey, string> = {
  recovery: "Chưa có Hồi phục",
  sleep_score: "Chưa có Sleep Score của Garmin",
  sleep_debt: "Chưa có nợ ngủ",
  load: "Chưa đủ 28 ngày tải tập để tính ACWR",
  recovery_time: "Chưa tính được thời gian hồi phục",
  stress: "Chưa có căng thẳng hôm qua",
};

/** Số giờ làm tròn tới giờ: `24 giờ`; dưới nửa giờ nhưng còn dương thì `dưới 1 giờ`. */
export function formatHours(hours: number): string {
  if (hours <= 0) return "0 giờ";
  const rounded = Math.round(hours);
  return rounded === 0 ? "dưới 1 giờ" : `${formatNumber(rounded)} giờ`;
}

/** Dòng giờ hồi phục còn lại lúc thức dậy. */
export function recoveryHoursNote(hours: number): string {
  return hours <= 0
    ? "Không còn giờ hồi phục từ các buổi tập gần đây."
    : `Còn khoảng ${formatHours(hours)} hồi phục từ các buổi tập gần đây, tính lúc thức dậy.`;
}

/** Mô tả giá trị gốc của một thành phần: `76%`, `85 điểm`, `nợ 2g03p`, `ACWR 1,42 lúc thức dậy`, `còn 24 giờ`, `thấp hơn nền`. */
export function partDetail(part: Pick<ReadinessPart, "key" | "value">): string {
  const { key, value } = part;
  switch (key) {
    case "recovery":
      return formatPercent(value);
    case "sleep_score":
      return `${formatNumber(value)} điểm`;
    case "sleep_debt":
      return Math.round(value) <= 0 ? "không nợ" : `nợ ${formatDuration(value)}`;
    case "load":
      // Tính tới lúc thức dậy, trước buổi tập trong ngày, nên có thể thấp hơn ACWR cuối ngày của thẻ Trạng thái.
      return `ACWR ${formatNumber(value, { fractionDigits: 2 })} lúc thức dậy`;
    case "recovery_time":
      return value <= 0 ? "không còn giờ hồi phục" : `còn ${formatHours(value)}`;
    case "stress":
      return value <= -0.5 ? "thấp hơn nền" : value >= 0.5 ? "cao hơn nền" : "gần nền";
  }
}

/** Phần trăm trọng số đã chia lại, làm tròn: `30%`. */
export const shareText = (share: number): string => formatPercent(share * 100);

export const CALIBRATION_NOTE =
  "Tạm tính: chưa có đủ 30 ngày cảm nhận năng lượng 1–5 để hiệu chỉnh trọng số, và Garmin không trả Training Readiness để đối chiếu.";
