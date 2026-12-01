import { EMPTY_VALUE, isFiniteNumber, MINUS_SIGN, RANGE_DASH, VN_LOCALE } from "./constants";

export interface NumberFormatOptions {
  /** Số chữ số thập phân cố định, mặc định 0. */
  fractionDigits?: number;
}

type Value = number | null | undefined;

const formatters = new Map<string, Intl.NumberFormat>();

function getFormatter(fractionDigits: number, signDisplay: "negative" | "exceptZero"): Intl.NumberFormat {
  const key = `${fractionDigits}:${signDisplay}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(VN_LOCALE, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
      roundingMode: "halfExpand",
      signDisplay,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

function format(value: number, fractionDigits: number, signDisplay: "negative" | "exceptZero"): string {
  return getFormatter(fractionDigits, signDisplay).format(value).replace("-", MINUS_SIGN);
}

function withUnit(text: string, unit: string | undefined): string {
  if (!unit) return text;
  return unit === "%" ? `${text}%` : `${text} ${unit}`;
}

/** Số kiểu Việt Nam: `8.432`, `12,4`, `−3`. Không hợp lệ → `—`. */
export function formatNumber(value: Value, { fractionDigits = 0 }: NumberFormatOptions = {}): string {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  return format(value, fractionDigits, "negative");
}

/** Số kèm đơn vị cách một khoảng trắng: `58 ms`, `8.432 bước`. Đơn vị `%` viết liền. */
export function formatWithUnit(value: Value, unit: string, options?: NumberFormatOptions): string {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  return withUnit(formatNumber(value, options), unit);
}

/** Phần trăm từ điểm phần trăm 0–100: 72 → `72%`. */
export function formatPercent(value: Value, options?: NumberFormatOptions): string {
  return formatWithUnit(value, "%", options);
}

/** Khoảng giá trị với gạch en: `12–14`, `50–60 ms`. Hai đầu đảo lại nếu ngược thứ tự. */
export function formatRange(low: Value, high: Value, unit?: string, options?: NumberFormatOptions): string {
  if (!isFiniteNumber(low) || !isFiniteNumber(high)) return EMPTY_VALUE;
  const from = formatNumber(Math.min(low, high), options);
  const to = formatNumber(Math.max(low, high), options);
  return withUnit(from === to ? from : `${from}${RANGE_DASH}${to}`, unit);
}

/** Chênh lệch có dấu: `+4 ms`, `−3 ms`, `0 ms` (không dấu khi làm tròn về 0). */
export function formatDelta(value: Value, unit?: string, { fractionDigits = 0 }: NumberFormatOptions = {}): string {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  return withUnit(format(value, fractionDigits, "exceptZero"), unit);
}
