import { createHash } from "node:crypto";

/** Múi giờ của lịch đồng bộ: cron và mốc trong khoá chống trùng đều tính theo giờ Việt Nam. */
export const SYNC_TIME_ZONE = "Asia/Ho_Chi_Minh";

/**
 * Mốc của một lần chạy theo lịch, cắt tới phút, ghi theo giờ địa phương kèm độ lệch:
 * `2026-12-08T06:00+07:00`. Cùng một thời điểm luôn cho cùng chuỗi, nên dùng được trong khoá.
 */
export function formatSlot(at: Date, timeZone: string = SYNC_TIME_ZONE): string {
  if (Number.isNaN(at.getTime())) throw new Error("Mốc không hợp lệ");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const offset = part("timeZoneName").replace(/^GMT/, "") || "+00:00";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}${offset}`;
}

/**
 * Mốc của một job do `schedule()` sinh: `createdOn` cắt xuống phút. pg-boss 12.41 không ghi mốc lên
 * job (`singleton_on` rỗng, `data` là dữ liệu tĩnh của lịch), nhưng lượt cron tạo job ngay trong phút
 * của mốc (đo được trễ dưới 1 giây) và mỗi mốc chỉ một job. `createdOn` không đổi khi job được thử lại,
 * nên mọi lần thử lại của cùng job cho cùng mốc. Ngoại lệ: job bù sau khi worker dừng quá 60 giây
 * (`missed: 'once'`) mang phút lúc bù, không phải phút danh nghĩa.
 * Đọc bằng `work(queue, { includeMetadata: true }, …)` để có `createdOn`.
 */
export function scheduledSlotOf(createdOn: Date): Date {
  if (Number.isNaN(createdOn.getTime())) throw new Error("Mốc không hợp lệ");
  return new Date(Math.floor(createdOn.getTime() / 60_000) * 60_000);
}

/** Khoá chống trùng của job đồng bộ theo lịch: `<user>:<mốc>`. */
export function syncUserKey(userId: string, slot: string): string {
  if (!userId.trim() || !slot.trim()) throw new Error("Khoá đồng bộ cần userId và mốc");
  return `${userId}:${slot}`;
}

/**
 * UUID cố định (định dạng v5, băm SHA-1) cho một khoá trong một hàng đợi. Dùng làm `id` của job thì
 * lần gửi thứ hai cùng khoá chạm khoá chính `(name, id)` của `pgboss.job` và bị bỏ qua
 * (`send` trả `null`), bất kể job trước đang chờ, đang chạy hay đã xong.
 */
export function jobIdFromKey(queue: string, key: string): string {
  const bytes = createHash("sha1").update(`kinetiq:${queue}:${key}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
