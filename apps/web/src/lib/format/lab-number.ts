import { EMPTY_VALUE, isFiniteNumber, MINUS_SIGN, VN_LOCALE } from "./constants";

const labValueFormatter = new Intl.NumberFormat(VN_LOCALE, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  roundingMode: "halfExpand",
  signDisplay: "negative",
});

/**
 * Giá trị xét nghiệm giữ chữ số thập phân có ý nghĩa, tối đa 2, bỏ số 0 cuối: `5.8` → `5,8`,
 * `1.24` → `1,24`, `412` → `412`, `1234` → `1.234`. Không hợp lệ → `—`. Không kèm đơn vị.
 */
export function formatLabValue(value: number | null | undefined): string {
  if (!isFiniteNumber(value)) return EMPTY_VALUE;
  return labValueFormatter.format(value).replace("-", MINUS_SIGN);
}

// Một dấu thập phân (`,` hoặc `.`), không dấu phân nhóm nghìn: `1.234` là 1,234 chứ không phải 1234.
const DECIMAL_PATTERN = /^[-−]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/;

/**
 * Đọc số người dùng gõ vào ô nhập: nhận `68,5` và `68.5`, bỏ mọi khoảng trắng, nhận dấu trừ `-` và `−`.
 * Ô rỗng (hoặc chỉ khoảng trắng) trả `null`; chữ, hai dấu thập phân hay dấu nghìn trả `NaN`.
 */
export function parseDecimalInput(text: string): number | null {
  const compact = text.replace(/\s+/g, "");
  if (compact === "") return null;
  if (!DECIMAL_PATTERN.test(compact)) return Number.NaN;
  return Number(compact.replace(MINUS_SIGN, "-").replace(",", "."));
}
