import type { MetricValue } from "@kinetiq/contracts";
import { getVnDateParts, toVnDateKey } from "../format";

/*
 * Khoảng phút trên trục 24 giờ của ngày `date` (phút từ 00:00 giờ Việt Nam, âm là tối hôm trước), dựng từ dữ
 * liệu các màn đã có: giấc ngủ chính từ `sleep.start`, `sleep.end`, khoảng vận động từ danh sách hoạt động.
 * Việt Nam không đổi giờ theo mùa nên lệch UTC cố định +07:00.
 */

export interface DayMinuteRange {
  startMin: number;
  endMin: number;
}

const VN_OFFSET = "+07:00";

/** Phút của mốc ISO tính từ 00:00 giờ Việt Nam ngày `date`; mốc hỏng cho `null`. */
export function minutesFromVnMidnight(iso: string, date: string): number | null {
  const at = Date.parse(iso);
  const midnight = Date.parse(`${date}T00:00:00${VN_OFFSET}`);
  if (!Number.isFinite(at) || !Number.isFinite(midnight)) return null;
  return Math.round((at - midnight) / 60_000);
}

/** Khoảng vận động của các hoạt động có `startAt` và `durationMin`; bỏ hoạt động thời lượng không dương. */
export function activityMinuteRanges(
  activities: ReadonlyArray<{ startAt: string; durationMin: number }>,
  date: string,
): DayMinuteRange[] {
  return activities.flatMap((a) => {
    const start = minutesFromVnMidnight(a.startAt, date);
    if (start === null || !(a.durationMin > 0)) return [];
    return [{ startMin: start, endMin: start + Math.round(a.durationMin) }];
  });
}

/** Giấc ngủ chính từ `sleep.start`, `sleep.end` của màn Giấc ngủ; thiếu một đầu hay ngược chiều cho `null`. */
export function sleepMinuteRange(metrics: ReadonlyArray<MetricValue>): DayMinuteRange | null {
  const valueOf = (code: MetricValue["code"]) => {
    const m = metrics.find((x) => x.code === code);
    return m?.status === "ok" && typeof m.value === "number" && Number.isFinite(m.value) ? m.value : null;
  };
  const startMin = valueOf("sleep.start");
  const endMin = valueOf("sleep.end");
  if (startMin === null || endMin === null || endMin <= startMin) return null;
  return { startMin, endMin };
}

/**
 * Ngày và phút hiện tại giờ Việt Nam, để trang server truyền `today`, `nowMinute` cho biểu đồ (thành phần
 * biểu đồ không tự đọc đồng hồ).
 */
export function vnNow(at: number = Date.now()): { date: string; minute: number } {
  const { hour, minute } = getVnDateParts(at);
  return { date: toVnDateKey(at), minute: hour * 60 + minute };
}
