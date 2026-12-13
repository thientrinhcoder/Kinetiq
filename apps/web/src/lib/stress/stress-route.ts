/** Đường dẫn trang Căng thẳng. */
export const STRESS_PATH = "/chi-so/cang-thang";

/** Hôm nay là `/chi-so/cang-thang`, ngày khác là `/chi-so/cang-thang?ngay=2026-12-05`. */
export function stressDateHref(date: string, today: string): string {
  return date === today ? STRESS_PATH : `${STRESS_PATH}?ngay=${date}`;
}
