// Chế độ `overlap-activity`: giả lập thiết bị thứ hai bấm `stop_watch` cùng lúc với mỗi buổi tập
// (MT-40-14, docs/garmin-multi-device-rules.md mục 4.3). Bản chèn sao chép buổi gốc, đổi `activityId`,
// `activityType.typeKey = "stop_watch"`, `distance = 0`, bắt đầu sớm hơn 2 phút, dài hơn 7 phút; giây
// theo vùng giữ nguyên (thiết bị thứ hai cũng đo nhịp tim). Giao với buổi gốc = 100% buổi gốc → trùng.

/** Cộng vào `activityId` gốc để ra id bản chèn: ổn định giữa các lần gọi, không trùng id thật. */
export const OVERLAP_ID_OFFSET = 1_000_000_000_000;
export const OVERLAP_START_EARLIER_SEC = 120;
export const OVERLAP_EXTRA_DURATION_SEC = 420;

/** `YYYY-MM-DD HH:mm:ss[.f]` (không múi giờ) dời đi `deltaSec` giây; dạng khác giữ nguyên. */
function shiftNaive(value: unknown, deltaSec: number): unknown {
  if (typeof value !== "string") return value;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(\.\d+)?$/.exec(value);
  if (!m) return value;
  const ms = Date.parse(`${m[1]}T${m[2]}Z`);
  if (Number.isNaN(ms)) return value;
  const iso = new Date(ms + deltaSec * 1000).toISOString();
  return `${iso.slice(0, 10)}${value[10]}${iso.slice(11, 19)}${m[3] ?? ""}`;
}

/** Bản `stop_watch` chồng lên một buổi; `null` khi buổi thiếu `activityId` số hoặc `duration`. */
export function overlappingCopy(item: unknown): Record<string, unknown> | null {
  if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
  const o = item as Record<string, unknown>;
  if (typeof o.activityId !== "number" || typeof o.duration !== "number") return null;
  const type = typeof o.activityType === "object" && o.activityType !== null ? (o.activityType as Record<string, unknown>) : {};
  const copy: Record<string, unknown> = {
    ...o,
    activityId: o.activityId + OVERLAP_ID_OFFSET,
    activityName: "Stopwatch (thiết bị thứ hai)",
    activityType: { ...type, typeKey: "stop_watch" },
    distance: 0,
    startTimeGMT: shiftNaive(o.startTimeGMT, -OVERLAP_START_EARLIER_SEC),
    startTimeLocal: shiftNaive(o.startTimeLocal, -OVERLAP_START_EARLIER_SEC),
    duration: o.duration + OVERLAP_EXTRA_DURATION_SEC,
  };
  if (typeof o.beginTimestamp === "number") copy.beginTimestamp = o.beginTimestamp - OVERLAP_START_EARLIER_SEC * 1000;
  if (typeof o.elapsedDuration === "number") copy.elapsedDuration = o.elapsedDuration + OVERLAP_EXTRA_DURATION_SEC;
  return copy;
}

/** Mảng buổi tập kèm một bản chèn ngay sau mỗi buổi (bỏ qua bản đã là bản chèn). */
export function withOverlappingActivities(items: readonly unknown[]): unknown[] {
  const out: unknown[] = [];
  for (const item of items) {
    out.push(item);
    const id = (item as { activityId?: unknown } | null)?.activityId;
    if (typeof id === "number" && id >= OVERLAP_ID_OFFSET) continue;
    const copy = overlappingCopy(item);
    if (copy) out.push(copy);
  }
  return out;
}
