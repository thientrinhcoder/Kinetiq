// Chia khoảng ngày của một lượt tính lại lịch sử thành lô 14 ngày. Hàm thuần, không đụng DB.

/** Số ngày của một lô: đủ nhỏ để một job chạy vài chục giây, đủ lớn để chia sẻ một lần đọc dữ liệu. */
export const HISTORY_BATCH_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

export const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

export interface HistoryBatch {
  /** Các ngày của lô, tăng dần, từ `cursorDate` tới `min(cursorDate + 13, toDate)`. */
  dates: string[];
  /** Ngày đầu của lô kế tiếp; `null` khi lô này đã chạm `toDate`. */
  nextCursorDate: string | null;
}

/** Lô bắt đầu ở `cursorDate`. Ném `RangeError` khi `cursorDate` sau `toDate`. */
export function historyBatch(cursorDate: string, toDate: string): HistoryBatch {
  if (cursorDate > toDate) throw new RangeError(`cursorDate ${cursorDate} sau toDate ${toDate}`);
  const dates: string[] = [];
  for (let i = 0; i < HISTORY_BATCH_DAYS; i += 1) {
    const date = shiftDate(cursorDate, i);
    if (date > toDate) break;
    dates.push(date);
  }
  const next = shiftDate(cursorDate, HISTORY_BATCH_DAYS);
  return { dates, nextCursorDate: next > toDate ? null : next };
}

/** Số lô cần để phủ `[from, to]`. */
export function historyBatchCount(from: string, to: string): number {
  if (from > to) return 0;
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
  return Math.ceil(days / HISTORY_BATCH_DAYS);
}
