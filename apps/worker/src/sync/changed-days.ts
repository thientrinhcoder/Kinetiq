// Ngày sinh lý cần tính lại điểm sau một lần đồng bộ. Hàm thuần: so kết quả chuẩn hoá của các bản thô
// trước và sau lần ghi (cùng khoảng ngày), cộng các dòng chuẩn hoá vừa bị xoá, rồi đổi mỗi dòng khác
// nhau thành ngày sinh lý nó thuộc về. Ngày sinh lý D là `[giờ dậy D, giờ dậy D + 1)`, thiếu giấc ngủ
// chính thì mốc 04:00 giờ Việt Nam (`physiologicalDayWindow`). Cửa sổ Strain của D cắt ở giờ đi ngủ
// đêm D (`sleep_start` của bản ngày D + 1, `strainDayWindow`), nên bản giấc ngủ ngày D đổi giờ dậy
// hoặc giờ đi ngủ đều đánh dấu thêm D − 1. Bảng theo ngày lịch (`day_series`, `fitness_metrics`,
// `body_measurements`, `cycle_days`) đánh dấu đúng ngày của dòng; chi tiết buổi tập theo ngày sinh lý
// của giờ bắt đầu buổi.
// Các điểm đọc theo chuỗi thì ảnh hưởng của ngày d không có hạn: tải một buổi (EWMA mãn tính, chuỗi TRIMP 112 ngày
// của ACWR Strain), mẫu nhịp tim (TRIMP của ngày d), một lần đo VO2 max (xu hướng 28 ngày, nhãn phát lại 14 ngày) hay
// HRV Status của d đều còn nằm trong điểm của mọi ngày sau d. Một lần cân ở d là cân nặng của bài không tạ cho mọi
// ngày sau d tới lần cân kế tiếp. Các thay đổi đó nên đánh dấu mọi ngày từ d tới `through`
// (thường là hôm nay), không cắt ở số ngày cố định.
// Sẵn sàng tập của ngày d + 1 đọc Căng thẳng, Hồi phục và buổi tập của ngày d, nên mọi ngày đổi còn đánh dấu thêm ngày sau nó
// (tới `through`).
import {
  physiologicalDayWindow,
  vietnamDateOf,
  type NormalizedGarminData,
} from "@kinetiq/sources";

/** Cột tối thiểu của dòng chuẩn hoá để biết nó thuộc ngày nào. */
export interface DayRows {
  dailyMetrics: readonly { metricDate: string }[];
  sleeps: readonly { sleepDate: string; sleepEnd: Date }[];
  hrSamples: readonly { ts: Date }[];
  activities: readonly { startAt: Date; durationSeconds: number }[];
  daySeries: readonly { metricDate: string }[];
  activityDetails: readonly { startAt: Date }[];
  fitnessMetrics: readonly { metricDate: string }[];
  bodyMeasurements: readonly { measureDate: string }[];
  cycleDays: readonly { cycleDate: string }[];
}

export interface ChangedDaysInput {
  /** Chuẩn hoá các bản thô đã lưu trước lần ghi này (cùng khoảng ngày). */
  before: NormalizedGarminData;
  /** Chuẩn hoá các bản thô sau lần ghi này. */
  after: NormalizedGarminData;
  /** Dòng chuẩn hoá vừa bị xoá khỏi bảng vì không còn trong `after`. */
  removed?: DayRows;
  /** Ngày muộn nhất được đánh dấu khi mở rộng về sau (thường là hôm nay giờ Việt Nam); thiếu thì không mở rộng. */
  through?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const shiftDate = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

type WakeOf = (date: string) => Date | null;

function wakeLookup(rows: readonly { sleepDate: string; sleepEnd: Date }[]): WakeOf {
  const map = new Map(rows.map((s) => [s.sleepDate, s.sleepEnd]));
  return (date) => map.get(date) ?? null;
}

function bedtimeLookup(rows: readonly { sleepDate: string; sleepStart: Date }[]): WakeOf {
  const map = new Map(rows.map((s) => [s.sleepDate, s.sleepStart]));
  return (date) => map.get(date) ?? null;
}

/**
 * Ngày sinh lý chứa thời điểm `at`: ngày lịch Việt Nam `c` của `at` nếu `at` không trước giờ dậy của
 * ngày `c` (thiếu thì 04:00), ngược lại là ngày trước đó.
 */
export function physiologicalDateOf(at: Date, wakeOf: WakeOf): string {
  const calendar = vietnamDateOf(at);
  const { start } = physiologicalDayWindow(calendar, wakeOf(calendar), null);
  return at.getTime() >= start.getTime() ? calendar : shiftDate(calendar, -1);
}

/** Mọi ngày sinh lý mà khoảng `[start, start + duration)` chạm vào (buổi tập qua nửa đêm chạm hai ngày). */
export function physiologicalDatesOfSpan(start: Date, durationSeconds: number, wakeOf: WakeOf): string[] {
  const first = physiologicalDateOf(start, wakeOf);
  const endMs = start.getTime() + Math.max(0, durationSeconds) * 1000;
  const last = endMs > start.getTime() ? physiologicalDateOf(new Date(endMs - 1), wakeOf) : first;
  const dates: string[] = [];
  for (let d = first; d <= last; d = shiftDate(d, 1)) dates.push(d);
  return dates;
}

/** So nội dung hai dòng, bỏ `rawPayloadId` (cùng giá trị có thể đến từ bản thô khác, ví dụ cửa sổ trượt). */
function sameContent(a: object, b: object): boolean {
  return JSON.stringify({ ...a, rawPayloadId: undefined }) === JSON.stringify({ ...b, rawPayloadId: undefined });
}

/** Dòng chỉ có ở một bên hoặc khác nội dung giữa hai bên, theo khoá chống trùng của bảng. */
function diffByKey<T extends object>(
  before: readonly T[],
  after: readonly T[],
  key: (row: T) => string,
): { before: T[]; after: T[] } {
  const old = new Map(before.map((r) => [key(r), r]));
  const now = new Map(after.map((r) => [key(r), r]));
  const changedKeys = new Set<string>();
  for (const [k, r] of old) {
    const n = now.get(k);
    if (!n || !sameContent(r, n)) changedKeys.add(k);
  }
  for (const k of now.keys()) if (!old.has(k)) changedKeys.add(k);
  return {
    before: before.filter((r) => changedKeys.has(key(r))),
    after: after.filter((r) => changedKeys.has(key(r))),
  };
}

/**
 * Ngày của một tập dòng. Giấc ngủ gắn vào ngày thức dậy; `wakeShifted` thêm ngày trước đó (ngày sinh
 * lý trước kết thúc ở giờ dậy này, cửa sổ Strain của nó kết thúc ở giờ đi ngủ này). Nhịp tim và buổi tập theo ngày sinh lý, tính bằng giờ dậy `wakeOf`.
 */
function addDaysOf(out: Set<string>, rows: DayRows, wakeOf: WakeOf, wakeShifted: (sleepDate: string) => boolean): void {
  for (const r of rows.dailyMetrics) out.add(r.metricDate);
  for (const r of rows.sleeps) {
    out.add(r.sleepDate);
    if (wakeShifted(r.sleepDate)) out.add(shiftDate(r.sleepDate, -1));
  }
  for (const r of rows.hrSamples) out.add(physiologicalDateOf(r.ts, wakeOf));
  for (const r of rows.activities) for (const d of physiologicalDatesOfSpan(r.startAt, r.durationSeconds, wakeOf)) out.add(d);
  for (const r of rows.daySeries) out.add(r.metricDate);
  for (const r of rows.activityDetails) out.add(physiologicalDateOf(r.startAt, wakeOf));
  for (const r of rows.fitnessMetrics) out.add(r.metricDate);
  for (const r of rows.bodyMeasurements) out.add(r.measureDate);
  for (const r of rows.cycleDays) out.add(r.cycleDate);
}

/** Dòng khác nhau giữa `before` và `after` ở mọi bảng, theo khoá chống trùng. */
function diffAll(before: NormalizedGarminData, after: NormalizedGarminData): { before: DayRows; after: DayRows } {
  const parts = {
    dailyMetrics: diffByKey(before.dailyMetrics, after.dailyMetrics, (r) => r.metricDate),
    sleeps: diffByKey(before.sleeps, after.sleeps, (r) => r.sleepDate),
    hrSamples: diffByKey(before.hrSamples, after.hrSamples, (r) => String(r.ts.getTime())),
    activities: diffByKey(before.activities, after.activities, (r) => r.sourceActivityId),
    daySeries: diffByKey(before.daySeries, after.daySeries, (r) => `${r.metricDate}|${r.kind}`),
    activityDetails: diffByKey(before.activityDetails, after.activityDetails, (r) => r.sourceActivityId),
    fitnessMetrics: diffByKey(before.fitnessMetrics, after.fitnessMetrics, (r) => r.metricDate),
    bodyMeasurements: diffByKey(before.bodyMeasurements, after.bodyMeasurements, (r) => r.measureDate),
    cycleDays: diffByKey(before.cycleDays, after.cycleDays, (r) => r.cycleDate),
  };
  const side = (k: "before" | "after"): DayRows => ({
    dailyMetrics: parts.dailyMetrics[k],
    sleeps: parts.sleeps[k],
    hrSamples: parts.hrSamples[k],
    activities: parts.activities[k],
    daySeries: parts.daySeries[k],
    activityDetails: parts.activityDetails[k],
    fitnessMetrics: parts.fitnessMetrics[k],
    bodyMeasurements: parts.bodyMeasurements[k],
    cycleDays: parts.cycleDays[k],
  });
  return { before: side("before"), after: side("after") };
}

/**
 * Tập ngày sinh lý (`YYYY-MM-DD`, tăng dần, không trùng) có dữ liệu chuẩn hoá đổi giữa `before` và
 * `after`, hoặc có dòng bị xoá. Rỗng khi hai bên giống hệt và không xoá dòng nào.
 */
export function changedPhysiologicalDays({ before, after, removed, through }: ChangedDaysInput): string[] {
  const diff = diffAll(before, after);

  const wakeBefore = wakeLookup(before.sleeps);
  const wakeAfter = wakeLookup(after.sleeps);
  const bedtimeBefore = bedtimeLookup(before.sleeps);
  const bedtimeAfter = bedtimeLookup(after.sleeps);
  // Giờ dậy đổi (kể cả thêm hay mất giấc ngủ chính) dời ranh giới giữa ngày D − 1 và D. Giờ đi ngủ
  // (`sleep_start` của bản ngày D) đổi thì cửa sổ Strain của D − 1 `[dậy D − 1, ngủ đêm D − 1)` đổi.
  const wakeShifted = (date: string) =>
    wakeBefore(date)?.getTime() !== wakeAfter(date)?.getTime() ||
    bedtimeBefore(date)?.getTime() !== bedtimeAfter(date)?.getTime();

  const out = new Set<string>();
  addDaysOf(out, diff.before, wakeBefore, wakeShifted);
  addDaysOf(out, diff.after, wakeAfter, wakeShifted);
  // Dòng bị xoá luôn dời ranh giới nếu là giấc ngủ: không còn giờ dậy đó.
  if (removed) addDaysOf(out, removed, wakeAfter, () => true);

  if (through !== undefined) {
    for (const d of [...out]) {
      const next = shiftDate(d, 1);
      if (next <= through) out.add(next);
    }
    // Ngày mà thay đổi lan về sau qua chuỗi: tải buổi (`activity_details.vendor_load` cũng đổi `activityDetails`),
    // mẫu nhịp tim, VO2 max, HRV Status.
    const seeds = new Set<string>();
    for (const a of [...diff.before.activities, ...diff.after.activities, ...(removed?.activities ?? [])]) {
      for (const d of physiologicalDatesOfSpan(a.startAt, a.durationSeconds, wakeAfter)) seeds.add(d);
    }
    for (const a of [...diff.before.activityDetails, ...diff.after.activityDetails, ...(removed?.activityDetails ?? [])]) {
      seeds.add(physiologicalDateOf(a.startAt, wakeAfter));
    }
    for (const h of [...diff.before.hrSamples, ...diff.after.hrSamples, ...(removed?.hrSamples ?? [])]) {
      seeds.add(physiologicalDateOf(h.ts, wakeAfter));
    }
    const vo2 = diffByKey(
      before.fitnessMetrics.map((r) => ({ metricDate: r.metricDate, vo2max: r.vo2max })),
      after.fitnessMetrics.map((r) => ({ metricDate: r.metricDate, vo2max: r.vo2max })),
      (r) => r.metricDate,
    );
    for (const r of [...vo2.before, ...vo2.after, ...(removed?.fitnessMetrics ?? [])]) seeds.add(r.metricDate);
    const hrv = diffByKey(
      before.dailyMetrics.map((r) => ({ metricDate: r.metricDate, hrvStatus: r.hrvStatus })),
      after.dailyMetrics.map((r) => ({ metricDate: r.metricDate, hrvStatus: r.hrvStatus })),
      (r) => r.metricDate,
    );
    for (const r of [...hrv.before, ...hrv.after]) seeds.add(r.metricDate);
    const weight = diffByKey(
      before.bodyMeasurements.map((r) => ({ measureDate: r.measureDate, weightKg: r.weightKg })),
      after.bodyMeasurements.map((r) => ({ measureDate: r.measureDate, weightKg: r.weightKg })),
      (r) => r.measureDate,
    );
    for (const r of [...weight.before, ...weight.after, ...(removed?.bodyMeasurements ?? [])]) seeds.add(r.measureDate);
    for (const seed of seeds) {
      for (let d = seed; d <= through; d = shiftDate(d, 1)) out.add(d);
      out.add(seed);
    }
  }
  return [...out].sort();
}

/** Số ngày gần nhất tính lại khi hồ sơ nhịp tim đổi: Strain, tải và vùng của các ngày đó dùng HRmax mới. */
export const PROFILE_RECOMPUTE_DAYS = 28;

/** Phần hồ sơ nhịp tim nguồn mà công thức điểm dùng: HRmax và năm mốc vùng. */
export interface HrProfileScoringFields {
  hrMaxUsedBpm: number | null;
  zone1FloorBpm: number | null;
  zone2FloorBpm: number | null;
  zone3FloorBpm: number | null;
  zone4FloorBpm: number | null;
  zone5FloorBpm: number | null;
}

const HR_PROFILE_SCORING_KEYS = [
  "hrMaxUsedBpm",
  "zone1FloorBpm",
  "zone2FloorBpm",
  "zone3FloorBpm",
  "zone4FloorBpm",
  "zone5FloorBpm",
] as const satisfies readonly (keyof HrProfileScoringFields)[];

/**
 * Hồ sơ nhịp tim đổi phần dùng cho điểm giữa trước và sau lần ghi. `after = null` (lần này không ghi hồ sơ,
 * dòng cũ giữ nguyên) là không đổi; chưa có dòng trước đó mà nay có là đổi.
 */
export function hrProfileChanged(before: HrProfileScoringFields | null, after: HrProfileScoringFields | null): boolean {
  if (!after) return false;
  if (!before) return true;
  return HR_PROFILE_SCORING_KEYS.some((k) => before[k] !== after[k]);
}

/** `count` ngày liền nhau kết thúc ở `today` (gồm cả hai đầu), tăng dần. */
export function recentDays(today: string, count: number = PROFILE_RECOMPUTE_DAYS): string[] {
  return Array.from({ length: count }, (_, i) => shiftDate(today, i - count + 1));
}

/** Mọi ngày từ ngày sớm nhất của `days` tới `through`; rỗng khi `days` rỗng. */
export function daysThrough(days: readonly string[], through: string): string[] {
  const [first] = [...days].sort();
  if (first === undefined) return [];
  const all: string[] = [];
  for (let day = first; day <= through; day = shiftDate(day, 1)) all.push(day);
  return all;
}

/** Hợp các tập ngày, tăng dần, không trùng. */
export function mergeDays(...lists: readonly (readonly string[])[]): string[] {
  return [...new Set(lists.flat())].sort();
}
