// Kiểm khoảng ngày lịch `YYYY-MM-DD` của lệnh đồng bộ và chuẩn hoá lại.

/** Giới hạn của adapter Garmin cho một lần kéo; chia khúc dài hơn là việc của nạp lịch sử. */
export const MAX_RANGE_DAYS = 30;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function isCalendarDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** Ném `RangeError` tiếng Việt khi ngày sai hình thức, `from > to` hoặc dài quá `maxDays`. */
export function assertDateRange(range: { from: string; to: string }, maxDays = MAX_RANGE_DAYS): void {
  if (!isCalendarDate(range.from) || !isCalendarDate(range.to)) {
    throw new RangeError("Ngày phải có dạng YYYY-MM-DD và là ngày có thật.");
  }
  if (range.from > range.to) throw new RangeError("Ngày bắt đầu phải không sau ngày kết thúc.");
  const days = (Date.parse(`${range.to}T00:00:00Z`) - Date.parse(`${range.from}T00:00:00Z`)) / DAY_MS + 1;
  if (days > maxDays) throw new RangeError(`Khoảng ngày tối đa ${maxDays} ngày; hãy chia nhỏ.`);
}
