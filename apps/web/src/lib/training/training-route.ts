/** Đường dẫn trang Tập luyện. */
export const TRAINING_PATH = "/chi-so/tap-luyen";

/** Hôm nay là `/chi-so/tap-luyen`, ngày khác là `/chi-so/tap-luyen?ngay=2026-12-08`. */
export function trainingDateHref(date: string, today: string): string {
  return date === today ? TRAINING_PATH : `${TRAINING_PATH}?ngay=${date}`;
}
