import { energyBandOf, type Energy, type EnergyBand } from "@kinetiq/contracts";
import { BatteryFull, BatteryLow, BatteryMedium, BatteryWarning, type LucideIcon } from "lucide-react";
import { EMPTY_VALUE, formatNumber, formatTime, toVnDateKey } from "@/lib/format";

/*
 * Dải, nhãn, màu và chữ phụ của vòng Năng lượng (Spec §17.2). Làm tròn trước, xếp dải sau như các điểm
 * khác. Tài liệu: docs/design/energy-ring.md.
 */

/** Token màu riêng của Năng lượng trong apps/web/src/styles/tokens.css (không có tiền tố `--color-`). */
export type EnergyColorToken = "energy-full" | "energy-ok" | "energy-low" | "energy-drained";

export interface EnergyBandInfo {
  band: EnergyBand;
  label: string;
  colorToken: EnergyColorToken;
}

export const ENERGY_BAND_INFO: Record<EnergyBand, EnergyBandInfo> = {
  full: { band: "full", label: "Dồi dào", colorToken: "energy-full" },
  ok: { band: "ok", label: "Ổn", colorToken: "energy-ok" },
  low: { band: "low", label: "Đang cạn", colorToken: "energy-low" },
  drained: { band: "drained", label: "Cần nghỉ", colorToken: "energy-drained" },
};

/** Lớp Tailwind tĩnh cho từng token Năng lượng (Tailwind không sinh lớp ghép chuỗi lúc chạy). */
export const ENERGY_COLOR_CLASSES: Record<EnergyColorToken, { text: string; stroke: string }> = {
  "energy-full": { text: "text-energy-full", stroke: "stroke-energy-full" },
  "energy-ok": { text: "text-energy-ok", stroke: "stroke-energy-ok" },
  "energy-low": { text: "text-energy-low", stroke: "stroke-energy-low" },
  "energy-drained": { text: "text-energy-drained", stroke: "stroke-energy-drained" },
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

/** Hai chữ số ngày/tháng của một ngày `YYYY-MM-DD`: `11/12`. */
function dayMonth(dateKey: string): string {
  const [, month, day] = dateKey.split("-");
  return `${day}/${month}`;
}

/** Thời điểm dữ liệu của chữ phụ: `14:02` khi cùng ngày với `date`, khác ngày thì `16:19, 11/12`. */
function asOfParts(energy: Energy, date: string): { time: string; day: string | null } | null {
  if (energy.asOf === null) return null;
  const at = new Date(energy.asOf);
  const time = formatTime(at);
  if (time === EMPTY_VALUE) return null;
  const key = toVnDateKey(at);
  return { time, day: key === date ? null : dayMonth(key) };
}

/**
 * Chữ phụ dưới nhãn dải cho ngày `date` (`YYYY-MM-DD`): dữ liệu lấy sau khi ngày đóng `Cuối ngày`;
 * ngày của `asOf` (giờ Việt Nam) trùng `date` thì `Garmin · 14:02`, khác ngày thì
 * `Garmin · 16:19, 11/12`; thiếu giờ thì `Garmin`; chưa có số thì `null`.
 */
export function energyCaption(energy: Energy, date: string): string | null {
  if (roundEnergy(energy.value) === null) return null;
  if (energy.final) return "Cuối ngày";
  const parts = asOfParts(energy, date);
  if (parts === null) return "Garmin";
  return parts.day === null ? `Garmin · ${parts.time}` : `Garmin · ${parts.time}, ${parts.day}`;
}

/**
 * Lời cho trình đọc màn hình, ví dụ `Năng lượng 84 phần trăm, mức Dồi dào, Garmin lúc 14:02, cao nhất 85,
 * thấp nhất 28`; khác ngày thì `Garmin lúc 16:19 ngày 11/12`.
 */
export function energyAriaLabel(energy: Energy, date: string): string {
  const info = energyBand(energy.value);
  if (!info) return "Năng lượng: chưa có dữ liệu";
  const parts = [`Năng lượng ${formatEnergy(energy.value)} phần trăm`, `mức ${info.label}`];
  if (roundEnergy(energy.value) !== null) {
    if (energy.final) parts.push("mức cuối ngày");
    else {
      const at = asOfParts(energy, date);
      parts.push(at === null ? "Garmin" : `Garmin lúc ${at.time}${at.day === null ? "" : ` ngày ${at.day}`}`);
    }
  }
  const max = roundEnergy(energy.max);
  const min = roundEnergy(energy.min);
  if (max !== null) parts.push(`cao nhất ${formatEnergy(max)}`);
  if (min !== null) parts.push(`thấp nhất ${formatEnergy(min)}`);
  return parts.join(", ");
}
