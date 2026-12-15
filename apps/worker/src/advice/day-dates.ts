// Ngày lịch dùng trong khối lời khuyên; không xuất ra khỏi gói (tên `shiftDate` đã có ở mô-đun khác của worker).
import { addDays } from "../schedule/slots.js";

/** Ngày `date` lùi hoặc tiến `days` ngày. */
export const shiftDate = addDays;

/** `n` ngày kết thúc ở `date`, cũ trước: `lastDays("2026-12-11", 3)` là 09, 10, 11/12. */
export function lastDays(date: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(date, i - (n - 1)));
}
