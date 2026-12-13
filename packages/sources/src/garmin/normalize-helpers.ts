// Hàm đọc JSON Garmin dùng chung cho các bộ chuẩn hoá. Hàm thuần; không bao giờ đổi trường vắng thành 0.

/** Giờ Việt Nam: UTC+7, không có giờ mùa hè. */
export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Khoảng ngày lịch giờ Việt Nam `YYYY-MM-DD`, gồm hai đầu. */
export interface DateRange {
  from: string;
  to: string;
}

/** Ngày lịch giờ Việt Nam (`YYYY-MM-DD`) của một thời điểm. */
export function vietnamDateOf(instant: Date): string {
  return new Date(instant.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** `[00:00 ngày from, 00:00 ngày sau to)` giờ Việt Nam, dạng UTC. */
export function vietnamDayBounds(range: DateRange): { start: Date; end: Date } {
  const start = new Date(Date.parse(`${range.from}T00:00:00Z`) - VN_OFFSET_MS);
  const end = new Date(Date.parse(`${range.to}T00:00:00Z`) + DAY_MS - VN_OFFSET_MS);
  return { start, end };
}

/** Số phút (làm tròn) từ 00:00 giờ Việt Nam của ngày `date` tới `instant`; âm là trước nửa đêm. */
export function vietnamMinuteOf(date: string, instant: Date): number {
  return Math.round((instant.getTime() - (Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS)) / 60_000);
}

export const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/**
 * Thời điểm Garmin: số mili giây epoch, hoặc chuỗi `*GMT` không có hậu tố múi giờ
 * (`2026-11-10T23:10:15.0`, `2026-11-14 02:56:26`) hiểu là UTC. Sai hình thức thì `null`.
 */
export function parseGarminInstant(value: unknown): Date | null {
  if (typeof value === "number") return Number.isFinite(value) ? new Date(value) : null;
  if (typeof value !== "string") return null;
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(\.\d+)?(Z|[+-]\d{2}:?\d{2})?$/.exec(value.trim());
  if (!m) return null;
  const ms = Date.parse(`${m[1]}T${m[2]}${m[3] ?? ""}${m[4] ?? "Z"}`);
  return Number.isNaN(ms) ? null : new Date(ms);
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function pick(value: unknown, ...path: string[]): unknown {
  let cur: unknown = value;
  for (const key of path) {
    const rec = asRecord(cur);
    if (!rec) return undefined;
    cur = rec[key];
  }
  return cur;
}

/** Phần tử mảng ở `path`, hoặc mảng rỗng khi vắng hay sai kiểu. */
export function list(value: unknown, ...path: string[]): unknown[] {
  const v = path.length === 0 ? value : pick(value, ...path);
  return Array.isArray(v) ? v : [];
}

/** Số hữu hạn hoặc `null`; không bao giờ đổi trường vắng thành 0. */
export function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Như `num` nhưng làm tròn cho cột `integer` (Garmin có lúc trả `131.0`). */
export function int(value: unknown): number | null {
  const n = num(value);
  return n === null ? null : Math.round(n);
}

/**
 * Số nguyên không âm: Garmin dùng số âm (`-1`, `-2`) cho "không đủ dữ liệu" ở stress, nên số âm thành
 * `null` thay vì lưu như một giá trị đo.
 */
export function nonNegInt(value: unknown): number | null {
  const n = int(value);
  return n !== null && n >= 0 ? n : null;
}

/** Như `nonNegInt` cho số thực. */
export function nonNeg(value: unknown): number | null {
  const n = num(value);
  return n !== null && n >= 0 ? n : null;
}

/** Mili giây sang giây (làm tròn); âm hoặc vắng thì `null`. */
export function msToSeconds(value: unknown): number | null {
  const n = nonNeg(value);
  return n === null ? null : Math.round(n / 1000);
}

/** Gam (đơn vị khối lượng của Garmin) sang kg, ba chữ số thập phân; âm hoặc vắng thì `null`. */
export function gramsToKg(value: unknown): number | null {
  const n = nonNeg(value);
  return n === null ? null : Math.round(n) / 1000;
}

export function str(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

export function bool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function dateStr(value: unknown): string | null {
  return typeof value === "string" && DATE_RE.test(value) ? value : null;
}

/** Giá trị đầu tiên khác `null`. */
export function first<T>(...values: (T | null)[]): T | null {
  for (const v of values) if (v !== null) return v;
  return null;
}

export function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
