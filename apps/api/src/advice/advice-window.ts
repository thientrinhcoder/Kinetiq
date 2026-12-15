// Khung giờ của lời khuyên (Spec §10.8): sáng 07:00–15:59, tập 16:00–20:59, tối 21:00–06:59 theo giờ Việt Nam. Trước
// 07:00, lời khuyên là tổng kết tối của hôm qua. Ngày đã qua chỉ có tổng kết tối.
import { HttpStatus, type PipeTransform } from "@nestjs/common";
import { ADVICE_WINDOW_STARTS, ADVICE_WINDOWS, type AdviceWindow } from "@kinetiq/contracts";
import { ApiException } from "../common/api-exception.js";
import { shiftDate, todayInVietnam } from "../today/today-date.js";

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Khung giờ đã chọn cho một lần đọc. */
export interface ResolvedWindow {
  /** Ngày của lời khuyên; trước 07:00 của hôm nay là hôm qua. */
  adviceDate: string;
  window: AdviceWindow;
  /** Các khung đã tới của ngày đang xem, theo thứ tự sáng, tập, tối. */
  availableWindows: AdviceWindow[];
}

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Phút trong ngày theo giờ Việt Nam của `now`. */
function vietnamMinutes(now: Date): number {
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

const WINDOW_LABELS: Record<AdviceWindow, string> = { morning: "buổi sáng", training: "buổi tập", evening: "tổng kết tối" };

/** Câu lỗi khi `window` chưa tới (hoặc ngày đã qua mà không phải tổng kết tối). */
export function windowNotAvailableMessage(window: AdviceWindow, pastDay: boolean): string {
  if (pastDay) return "Ngày đã qua chỉ có tổng kết tối.";
  return `Chưa tới khung ${WINDOW_LABELS[window]}: khung này mở từ ${ADVICE_WINDOW_STARTS[window]}.`;
}

/**
 * Khung của `date` lúc `now`. `requested` bỏ trống thì lấy khung hiện tại (khung mới nhất đã tới). `requested` chưa
 * tới thì ném `400 VALIDATION_FAILED` (path `window`) với câu tiếng Việt. `date` đã qua `TodayDatePipe`.
 */
export function resolveWindow(now: Date, date: string, requested?: AdviceWindow): ResolvedWindow {
  const today = todayInVietnam(now);
  let resolved: ResolvedWindow;
  if (date < today) {
    resolved = { adviceDate: date, window: "evening", availableWindows: ["evening"] };
  } else {
    const minutes = vietnamMinutes(now);
    const reached = ADVICE_WINDOWS.filter((w) => minutes >= minutesOf(ADVICE_WINDOW_STARTS[w]));
    resolved =
      reached.length === 0
        ? { adviceDate: shiftDate(date, -1), window: "evening", availableWindows: ["evening"] }
        : { adviceDate: date, window: reached[reached.length - 1]!, availableWindows: reached };
  }
  if (requested === undefined || requested === resolved.window) return resolved;
  if (!resolved.availableWindows.includes(requested)) {
    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
      { path: "window", message: windowNotAvailableMessage(requested, date < today) },
    ]);
  }
  return { ...resolved, window: requested };
}

export const INVALID_WINDOW_MESSAGE = "Khung giờ phải là morning, training hoặc evening.";

/** Kiểm query `window`: bỏ trống là khung hiện tại; giá trị lạ thì `400 VALIDATION_FAILED` (path `window`). */
export class AdviceWindowPipe implements PipeTransform<unknown, AdviceWindow | undefined> {
  transform(value: unknown): AdviceWindow | undefined {
    if (value === undefined || value === "") return undefined;
    if (typeof value === "string" && (ADVICE_WINDOWS as readonly string[]).includes(value)) return value as AdviceWindow;
    throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", [
      { path: "window", message: INVALID_WINDOW_MESSAGE },
    ]);
  }
}

/**
 * Giờ server. Ngoài production, `KINETIQ_NOW` (ISO, ví dụ `2026-12-12T16:30:00+07:00`) giả giờ để QA thử từng khung;
 * production luôn dùng giờ thật. Giá trị sai dạng thì bỏ qua.
 */
export function serverNow(env: NodeJS.ProcessEnv = process.env): Date {
  const fake = env.NODE_ENV === "production" ? undefined : env.KINETIQ_NOW?.trim();
  if (fake) {
    const at = new Date(fake);
    if (!Number.isNaN(at.getTime())) return at;
  }
  return new Date();
}
