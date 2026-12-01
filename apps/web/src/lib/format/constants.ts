// Quy ước hiển thị dùng chung cho mọi hàm định dạng.

export const VN_LOCALE = "vi-VN";
export const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

/** Hiển thị khi giá trị thiếu hoặc không hợp lệ. */
export const EMPTY_VALUE = "—";

/** Dấu trừ đúng ký tự (U+2212), thay cho gạch nối "-" mà Intl trả về. */
export const MINUS_SIGN = "−";

/** Gạch en (U+2013) cho khoảng giá trị, ví dụ `12–14`. */
export const RANGE_DASH = "–";

export function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
