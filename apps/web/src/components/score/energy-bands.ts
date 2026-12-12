import { energyBandOf, type Energy, type EnergyBand } from "@kinetiq/contracts";
import { BatteryFull, BatteryLow, BatteryMedium, BatteryWarning, type LucideIcon } from "lucide-react";
import { EMPTY_VALUE, formatNumber, formatTime } from "@/lib/format";
import type { ScoreColorToken } from "./score-bands";

/*
 * Dải, nhãn, màu và chữ phụ của vòng Năng lượng (Spec §17.2). Làm tròn trước, xếp dải sau như các điểm
 * khác. Tài liệu: docs/design/energy-ring.md.
 */

export interface EnergyBandInfo {
  band: EnergyBand;
  label: string;
  colorToken: ScoreColorToken;
}

export const ENERGY_BAND_INFO: Record<EnergyBand, EnergyBandInfo> = {
  full: { band: "full", label: "Dồi dào", colorToken: "recovery-good" },
  ok: { band: "ok", label: "Ổn", colorToken: "recovery-good" },
  low: { band: "low", label: "Đang cạn", colorToken: "recovery-fair" },
  drained: { band: "drained", label: "Cần nghỉ", colorToken: "recovery-low" },
};

/** Biểu tượng pin theo dải, luôn hiển thị cùng nhãn chữ. */
export const ENERGY_BAND_ICONS: Record<EnergyBand, LucideIcon> = {
  full: BatteryFull,
  ok: BatteryMedium,
  low: BatteryLow,
  drained: BatteryWarning,
};

/** Số đúng như sẽ hiển thị: kẹp vào 0–100 rồi làm tròn; thiếu hoặc không hữu hạn trả `null`. */
export function roundEnergy(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.round(Math.min(100, Math.max(0, value)));
}

/** Dải của số Năng lượng (xếp theo số đã làm tròn); `null` khi chưa có số. */
export function energyBand(value: number | null | undefined): EnergyBandInfo | null {
  const rounded = roundEnergy(value);
  return rounded === null ? null : ENERGY_BAND_INFO[energyBandOf(rounded)];
}

/** Chuỗi hiển thị: `84`; thiếu thì `—`. */
export function formatEnergy(value: number | null | undefined): string {
  const rounded = roundEnergy(value);
  return rounded === null ? EMPTY_VALUE : formatNumber(rounded);
}

/**
 * Chữ phụ dưới nhãn dải: ngày đã qua `Cuối ngày`; hôm nay `Garmin · 14:02` (giờ đồng bộ gần nhất, giờ
 * Việt Nam), thiếu giờ thì `Garmin`; chưa có số thì `null`.
 */
export function energyCaption(energy: Energy): string | null {
  if (roundEnergy(energy.value) === null) return null;
  if (energy.final) return "Cuối ngày";
  if (energy.asOf === null) return "Garmin";
  const time = formatTime(new Date(energy.asOf));
  return time === EMPTY_VALUE ? "Garmin" : `Garmin · ${time}`;
}

/** Lời cho trình đọc màn hình, ví dụ `Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85, thấp nhất 28`. */
export function energyAriaLabel(energy: Energy): string {
  const info = energyBand(energy.value);
  if (!info) return "Năng lượng: chưa có dữ liệu";
  const parts = [`Năng lượng ${formatEnergy(energy.value)} phần trăm`, `mức ${info.label}`];
  const caption = energyCaption(energy);
  if (caption) parts.push(caption === "Cuối ngày" ? "mức cuối ngày" : caption.replace(" · ", " lúc "));
  const max = roundEnergy(energy.max);
  const min = roundEnergy(energy.min);
  if (max !== null) parts.push(`cao nhất ${formatEnergy(max)}`);
  if (min !== null) parts.push(`thấp nhất ${formatEnergy(min)}`);
  return parts.join(", ");
}
