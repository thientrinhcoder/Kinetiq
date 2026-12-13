import { garminSleepBandOf, type GarminSleepBand, type GarminSleepScore } from "@kinetiq/contracts";
import { BadgeCheck, CircleCheck, CircleMinus, TriangleAlert, type LucideIcon } from "lucide-react";
import { EMPTY_VALUE, formatNumber } from "@/lib/format";

/*
 * Dải, nhãn và biểu tượng của vòng Giấc ngủ trên màn Hôm nay (Sleep Score của Garmin, ngưỡng qualifier
 * 90/80/60). Làm tròn trước, xếp dải sau như các điểm khác. Cung và chữ giữ màu tím Giấc ngủ; bốn mức
 * phân biệt nhau bằng nhãn chữ và biểu tượng, không bằng màu. Tài liệu: docs/design/score-bands.md.
 */

export interface GarminSleepBandInfo {
  band: GarminSleepBand;
  label: string;
  icon: LucideIcon;
}

export const GARMIN_SLEEP_BAND_INFO: Record<GarminSleepBand, GarminSleepBandInfo> = {
  excellent: { band: "excellent", label: "Rất tốt", icon: BadgeCheck },
  good: { band: "good", label: "Tốt", icon: CircleCheck },
  fair: { band: "fair", label: "Khá", icon: CircleMinus },
  poor: { band: "poor", label: "Kém", icon: TriangleAlert },
};

/** Mọi dải theo thứ tự từ cao xuống thấp, cho chú giải và trang thử. */
export const GARMIN_SLEEP_BANDS_DESC: readonly GarminSleepBandInfo[] = [
  GARMIN_SLEEP_BAND_INFO.excellent,
  GARMIN_SLEEP_BAND_INFO.good,
  GARMIN_SLEEP_BAND_INFO.fair,
  GARMIN_SLEEP_BAND_INFO.poor,
];

/** Số đúng như sẽ hiển thị: kẹp vào 0–100 rồi làm tròn; thiếu hoặc không hữu hạn trả `null`. */
export function roundGarminSleep(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Dải của Sleep Score Garmin (xếp theo số đã làm tròn); `null` khi chưa có số. */
export function garminSleepBand(value: number | null | undefined): GarminSleepBandInfo | null {
  const rounded = roundGarminSleep(value);
  return rounded === null ? null : GARMIN_SLEEP_BAND_INFO[garminSleepBandOf(rounded)];
}

/** Chuỗi hiển thị: `84`; thiếu thì `—`. */
export function formatGarminSleep(value: number | null | undefined): string {
  const rounded = roundGarminSleep(value);
  return rounded === null ? EMPTY_VALUE : formatNumber(rounded);
}

/** Dòng nguồn dưới nhãn dải: `Garmin`; chưa có số thì `null`. Điểm ngủ chốt sau khi dậy nên không có giờ. */
export function garminSleepCaption(sleep: GarminSleepScore): string | null {
  return roundGarminSleep(sleep.value) === null ? null : "Garmin";
}

/** Lời cho trình đọc màn hình: `Giấc ngủ 84 phần trăm, mức Tốt, Garmin`; chưa có số `Giấc ngủ: chưa có dữ liệu`. */
export function garminSleepAriaLabel(sleep: GarminSleepScore): string {
  const info = garminSleepBand(sleep.value);
  if (!info) return "Giấc ngủ: chưa có dữ liệu";
  return `Giấc ngủ ${formatGarminSleep(sleep.value)} phần trăm, mức ${info.label}, Garmin`;
}
