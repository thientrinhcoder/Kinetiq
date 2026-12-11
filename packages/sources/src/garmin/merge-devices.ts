// Gộp dữ liệu khi một người đeo hai thiết bị Garmin cùng tài khoản (Cirqa và Fenix). Hàm thuần:
// không đọc đồng hồ, môi trường hay mạng. Quy tắc: docs/garmin-multi-device-rules.md (mục 4.3, 4.4, 5)
// và docs/health-metrics-formula-spec.md (mục 2.1, 3.1, 6.2).
//
// - Mẫu nhịp tim: một `ts` một mẫu, payload kéo sau thắng; mẫu `null` hoặc ≤ 0 bị bỏ.
// - Nhóm Garmin đã gộp theo tài khoản (giấc ngủ chính, HRV, nhịp nghỉ, bước chân, Body Battery) lấy
//   nguyên, không có hàm ở đây.
// - Buổi tập: mọi `activityId` vẫn được lưu; bản ghi chính chọn lúc đọc bằng `selectPrimaryActivities`
//   (không đổi lược đồ), dùng chung cho danh sách buổi tập và tầng tính điểm.
// - Strain: `strainInputForDay` trả đầu vào đã gộp, chỉ một trong hai nguồn, không trộn.

/** Một mẫu nhịp tim trước khi gộp; `bpm` có thể `null` (Garmin trả `[ts, null]` khi không đeo). */
export interface HrSampleCandidate {
  ts: Date;
  bpm: number | null;
}

/**
 * Gộp mẫu nhịp tim theo `ts`: đầu vào phải theo thứ tự payload cũ trước, mới sau; cùng `ts` thì mẫu
 * đến sau thắng. Mẫu `bpm` null, không hữu hạn hoặc ≤ 0 bị bỏ (cột `bpm > 0`), kể cả khi nó đến sau
 * một mẫu hợp lệ cùng `ts` (mẫu hợp lệ trước đó được giữ). Mẫu ngoài 30–230 vẫn giữ: tầng tính điểm
 * lọc. Đầu ra sắp theo `ts` tăng dần.
 */
export function mergeHrSamples<T extends HrSampleCandidate>(
  samples: Iterable<T>,
): Array<T & { bpm: number }> {
  const byTs = new Map<number, T & { bpm: number }>();
  for (const s of samples) {
    const ms = s.ts.getTime();
    if (!Number.isFinite(ms)) continue;
    if (s.bpm === null || !Number.isFinite(s.bpm) || s.bpm <= 0) continue;
    byTs.set(ms, s as T & { bpm: number });
  }
  return [...byTs.entries()].sort((a, b) => a[0] - b[0]).map(([, s]) => s);
}

// --- ngủ trưa ---------------------------------------------------------------------------------

/** Một khoảng thời gian nửa mở `[start, end)`. */
export interface TimeInterval {
  start: Date;
  end: Date;
}

/**
 * Tổng ngủ trưa tự tính (mục 4.2 bước 2) khi Garmin không trả `napTimeSeconds`: độ dài hợp các giấc
 * của mọi thiết bị, bỏ phần nằm trong giấc ngủ chính. Giấc có `end ≤ start` bị bỏ. Đơn vị giây.
 * Hiện đồng bộ chỉ lưu `napTimeSeconds` của `sleep-daily`; hàm này dành cho tầng tính điểm khi có
 * từng giấc (`sleep-summaries: dailyNapDTOS[]`).
 */
export function napUnionSeconds(naps: Iterable<TimeInterval>, mainSleep: TimeInterval | null = null): number {
  const intervals = [...naps]
    .map((n) => [n.start.getTime(), n.end.getTime()] as [number, number])
    .filter(([s, e]) => Number.isFinite(s) && Number.isFinite(e) && e > s);
  let total = 0;
  for (const [s, e] of unionIntervals(intervals)) {
    const inMain = mainSleep ? coveredMs(s, e, [[mainSleep.start.getTime(), mainSleep.end.getTime()]]) : 0;
    total += e - s - inMain;
  }
  return total / 1000;
}

/** Hợp các khoảng `[s, e)`, sắp tăng dần, không giao nhau. */
function unionIntervals(intervals: ReadonlyArray<readonly [number, number]>): Array<[number, number]> {
  const sorted = intervals.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Array<[number, number]> = [];
  for (const [a, b] of sorted) {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Độ dài phần của `[s, e)` nằm trong hợp các khoảng đã có (ms). */
function coveredMs(s: number, e: number, intervals: ReadonlyArray<readonly [number, number]>): number {
  let total = 0;
  for (const [a, b] of unionIntervals(intervals.map(([x, y]) => [Math.max(x, s), Math.min(y, e)] as const))) {
    total += b - a;
  }
  return total;
}

// --- buổi tập ---------------------------------------------------------------------------------

/** Các cột của `activities` cần để gộp; `NormalizedActivity` và dòng DB đều thoả. */
export interface MergeableActivity {
  sourceActivityId: string;
  startAt: Date;
  durationSeconds: number;
  distanceM: number | null;
  hrZone1Seconds: number | null;
  hrZone2Seconds: number | null;
  hrZone3Seconds: number | null;
  hrZone4Seconds: number | null;
  hrZone5Seconds: number | null;
}

/** Giây theo vùng 1..5. */
export type ZoneSeconds = [number, number, number, number, number];

export interface ActivitySelection<T extends MergeableActivity> {
  activity: T;
  /** `true`: bản ghi chính, được hiển thị và được tính Strain dự phòng. */
  isPrimary: boolean;
  /** Buổi phụ: `sourceActivityId` của bản ghi chính mà nó trùng. Bản ghi chính: `null`. */
  duplicateOf: string | null;
}

/** Tỷ lệ giao tối thiểu so với buổi ngắn hơn để hai buổi là một (mục 4.3). */
export const DUPLICATE_OVERLAP_RATIO = 0.5;

const startMs = (a: MergeableActivity) => a.startAt.getTime();
const endMs = (a: MergeableActivity) => a.startAt.getTime() + Math.max(0, a.durationSeconds) * 1000;

/** Giây giao của hai buổi `[start, start + duration)`; 0 khi không giao. */
export function activityOverlapSeconds(a: MergeableActivity, b: MergeableActivity): number {
  return Math.max(0, Math.min(endMs(a), endMs(b)) - Math.max(startMs(a), startMs(b))) / 1000;
}

/**
 * Hai buổi là một khi chúng thật sự giao nhau và phần giao ≥ 50% thời lượng buổi ngắn hơn. Buổi
 * thời lượng 0 không giao với buổi nào nên không bao giờ trùng.
 */
export function isDuplicateActivity(a: MergeableActivity, b: MergeableActivity): boolean {
  const overlap = activityOverlapSeconds(a, b);
  if (overlap <= 0) return false;
  const shorter = Math.min(Math.max(0, a.durationSeconds), Math.max(0, b.durationSeconds));
  return overlap >= DUPLICATE_OVERLAP_RATIO * shorter;
}

/** Giây theo vùng của buổi; `null` khi Garmin không trả vùng nào. */
export function activityZoneSeconds(a: MergeableActivity): ZoneSeconds | null {
  const raw = [a.hrZone1Seconds, a.hrZone2Seconds, a.hrZone3Seconds, a.hrZone4Seconds, a.hrZone5Seconds];
  if (raw.every((v) => v === null || !Number.isFinite(v))) return null;
  return raw.map((v) => (v !== null && Number.isFinite(v) && v > 0 ? v : 0)) as ZoneSeconds;
}

const hasDistance = (a: MergeableActivity) => a.distanceM !== null && Number.isFinite(a.distanceM) && a.distanceM > 0;
const hasZones = (a: MergeableActivity) => (activityZoneSeconds(a) ?? [0]).some((v) => v > 0);

/** So `activityId`: số thì so như số (id Garmin), không thì so chuỗi. */
function compareActivityIds(a: string, b: string): number {
  const na = /^\d+$/.test(a) ? BigInt(a) : null;
  const nb = /^\d+$/.test(b) ? BigInt(b) : null;
  if (na !== null && nb !== null) return na < nb ? -1 : na > nb ? 1 : 0;
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Thứ tự ưu tiên làm bản ghi chính, dừng ở tiêu chí đầu tiên phân biệt được: có quãng đường > 0;
 * có giây theo vùng (tổng > 0); thời lượng dài hơn; `activityId` nhỏ hơn. Âm: `a` ưu tiên hơn `b`.
 */
export function comparePrimaryPriority(a: MergeableActivity, b: MergeableActivity): number {
  return (
    Number(hasDistance(b)) - Number(hasDistance(a)) ||
    Number(hasZones(b)) - Number(hasZones(a)) ||
    Math.max(0, b.durationSeconds) - Math.max(0, a.durationSeconds) ||
    compareActivityIds(a.sourceActivityId, b.sourceActivityId)
  );
}

const byStart = (a: MergeableActivity, b: MergeableActivity) =>
  startMs(a) - startMs(b) || compareActivityIds(a.sourceActivityId, b.sourceActivityId);

/**
 * Đánh dấu bản ghi chính và buổi phụ (trùng ≥ 50% với một bản ghi chính ưu tiên hơn). Duyệt theo thứ
 * tự ưu tiên: buổi đầu tiên chưa bị nhận là bản ghi chính và nhận mọi buổi còn lại trùng với nó. Một
 * buổi chỉ thành buổi phụ khi trùng với chính bản ghi chính, nên chuỗi A~B~C mà A không trùng C cho A
 * và C cùng là bản ghi chính (phần giao còn lại xử lý ở `primaryZoneWeights`). Không phụ thuộc thứ tự
 * đầu vào; `activityId` trùng nhau (cùng buổi đọc hai lần) giữ bản xuất hiện sau. Đầu ra sắp theo giờ
 * bắt đầu rồi `activityId`.
 */
export function selectPrimaryActivities<T extends MergeableActivity>(activities: Iterable<T>): ActivitySelection<T>[] {
  const unique = new Map<string, T>();
  for (const a of activities) unique.set(a.sourceActivityId, a);
  const ranked = [...unique.values()].sort((a, b) => comparePrimaryPriority(a, b) || byStart(a, b));
  const owner = new Map<string, string | null>();
  for (const candidate of ranked) {
    if (owner.has(candidate.sourceActivityId)) continue;
    owner.set(candidate.sourceActivityId, null);
    for (const other of ranked) {
      if (!owner.has(other.sourceActivityId) && isDuplicateActivity(candidate, other)) {
        owner.set(other.sourceActivityId, candidate.sourceActivityId);
      }
    }
  }
  return [...unique.values()].sort(byStart).map((activity) => {
    const duplicateOf = owner.get(activity.sourceActivityId) ?? null;
    return { activity, isPrimary: duplicateOf === null, duplicateOf };
  });
}

export interface WeightedActivity<T extends MergeableActivity> {
  activity: T;
  /** `1 − giao với các bản ghi chính bắt đầu trước / thời lượng buổi`, trong [0, 1]. */
  weight: number;
  /** Giây theo vùng của buổi đã nhân `weight`; buổi không có vùng cho toàn 0. */
  zoneSeconds: ZoneSeconds;
}

/**
 * Hệ số cho Strain dự phòng: các bản ghi chính giao nhau < 50% vẫn là hai buổi, nhưng giây theo vùng
 * của buổi bắt đầu sau được nhân `(1 − giao / thời lượng buổi đó)` để phần giao chỉ tính một lần
 * (mục 4.3 bước 4). Giao tính trên hợp các bản ghi chính bắt đầu trước. Chỉ nhận bản ghi chính.
 */
export function primaryZoneWeights<T extends MergeableActivity>(primaries: Iterable<T>): WeightedActivity<T>[] {
  const sorted = [...primaries].sort(byStart);
  const earlier: Array<[number, number]> = [];
  return sorted.map((activity) => {
    const s = startMs(activity);
    const e = endMs(activity);
    const durationMs = e - s;
    const weight = durationMs > 0 ? Math.max(0, Math.min(1, 1 - coveredMs(s, e, earlier) / durationMs)) : 1;
    earlier.push([s, e]);
    const zones = activityZoneSeconds(activity) ?? [0, 0, 0, 0, 0];
    return { activity, weight, zoneSeconds: zones.map((v) => v * weight) as ZoneSeconds };
  });
}

// --- ngày sinh lý và đầu vào Strain ------------------------------------------------------------

/** Giờ Việt Nam: UTC+7, không có giờ mùa hè. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Ranh giới ngày mặc định khi không có giấc ngủ chính: 04:00 giờ Việt Nam. */
const DEFAULT_BOUNDARY_MS = 4 * 60 * 60 * 1000;

/**
 * Ngày sinh lý D (mục 2.1 đặc tả công thức): từ giờ dậy của giấc ngủ chính có `sleep_date = D` tới
 * giờ dậy của giấc ngủ chính `sleep_date = D + 1`; thiếu giấc ngủ nào thì mốc đó là 04:00 giờ Việt
 * Nam của ngày tương ứng. Khoảng nửa mở `[start, end)`.
 */
export function physiologicalDayWindow(
  date: string,
  wakeOfDay: Date | null,
  wakeOfNextDay: Date | null,
): { start: Date; end: Date } {
  const midnightUtc = Date.parse(`${date}T00:00:00Z`) - VN_OFFSET_MS;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(midnightUtc);
  if (!valid || new Date(midnightUtc + VN_OFFSET_MS).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Ngày "${date}" phải có dạng YYYY-MM-DD.`);
  }
  const start = wakeOfDay ?? new Date(midnightUtc + DEFAULT_BOUNDARY_MS);
  const end = wakeOfNextDay ?? new Date(midnightUtc + DAY_MS + DEFAULT_BOUNDARY_MS);
  return { start, end };
}

/**
 * Cửa sổ Strain của ngày D (quyết định chủ dự án 11/12/2026): từ giờ dậy ngày D tới giờ đi ngủ đêm D,
 * tức `sleep_start` của bản `sleeps` có `sleep_date = D + 1`; thiếu bản đó thì tới 04:00 giờ Việt Nam
 * ngày D + 1. Đầu cửa sổ như `physiologicalDayWindow` (thiếu giờ dậy D thì 04:00 ngày D). Khoảng nửa
 * mở `[start, end)`; giờ ngủ trước giờ dậy (dữ liệu lệch) cho cửa sổ rỗng `end = start`.
 */
export function strainDayWindow(
  date: string,
  wakeOfDay: Date | null,
  bedtimeOfNight: Date | null,
): { start: Date; end: Date } {
  const day = physiologicalDayWindow(date, wakeOfDay, null);
  const end = bedtimeOfNight ?? day.end;
  return { start: day.start, end: end.getTime() < day.start.getTime() ? day.start : end };
}

/** Mẫu nhịp tim hợp lệ cho Strain (mục 3.1 đặc tả công thức). */
export const VALID_HR_BPM = { min: 30, max: 230 } as const;

/** Khoảng hở tối đa giữa hai mẫu được tính (mục 6.2); dài hơn coi như không đeo. */
export const MAX_SAMPLE_GAP_SECONDS = 5 * 60;

export const ACTIVITIES_ONLY_LABEL = "Chỉ tính buổi tập";

interface StrainInputBase<T extends MergeableActivity> {
  /** Buổi tập của ngày đã đánh dấu chính/phụ. */
  activities: ActivitySelection<T>[];
  /** Số buổi phụ bị loại vì trùng một bản ghi chính. */
  excludedDuplicates: number;
}

export type StrainDayInput<S extends HrSampleCandidate, T extends MergeableActivity> =
  | (StrainInputBase<T> & {
      /** Đường chính: Strain chỉ từ mẫu nhịp tim; giây theo vùng của buổi tập không được cộng. */
      source: "hr_samples";
      samples: Array<S & { bpm: number }>;
      /** Tổng Δt (tới mẫu kế, tối đa 5 phút; mẫu cuối 0) của các mẫu, giây. */
      sampleSeconds: number;
      label: null;
    })
  | (StrainInputBase<T> & {
      /** Dự phòng: cả ngày không có mẫu hợp lệ; chỉ giây theo vùng của bản ghi chính. */
      source: "activities";
      weightedActivities: WeightedActivity<T>[];
      zoneSeconds: ZoneSeconds;
      label: typeof ACTIVITIES_ONLY_LABEL;
    })
  | (StrainInputBase<T> & { source: "none"; label: null });

/**
 * Đầu vào Strain đã gộp của một ngày sinh lý (mục 5 quy tắc nhiều thiết bị). Người gọi truyền mẫu và
 * buổi tập của đúng ngày đó (buổi tập theo giờ bắt đầu). Ngày có ít nhất một mẫu 30–230 thì chỉ dùng
 * mẫu (trùng `ts` giữ một); không thì chỉ dùng giây theo vùng của bản ghi chính, đã trừ phần giao;
 * không trộn hai cách. Không có cả hai: `source = "none"`.
 */
export function strainInputForDay<S extends HrSampleCandidate, T extends MergeableActivity>(
  hrSamples: Iterable<S>,
  activities: Iterable<T>,
): StrainDayInput<S, T> {
  const selection = selectPrimaryActivities(activities);
  const base: StrainInputBase<T> = {
    activities: selection,
    excludedDuplicates: selection.filter((s) => !s.isPrimary).length,
  };
  const samples = mergeHrSamples(hrSamples).filter((s) => s.bpm >= VALID_HR_BPM.min && s.bpm <= VALID_HR_BPM.max);
  if (samples.length > 0) {
    let sampleSeconds = 0;
    for (let i = 0; i + 1 < samples.length; i += 1) {
      const gap = (samples[i + 1]!.ts.getTime() - samples[i]!.ts.getTime()) / 1000;
      sampleSeconds += Math.min(gap, MAX_SAMPLE_GAP_SECONDS);
    }
    return { ...base, source: "hr_samples", samples, sampleSeconds, label: null };
  }
  const primaries = selection.filter((s) => s.isPrimary).map((s) => s.activity);
  const weighted = primaryZoneWeights(primaries).filter((w) => activityZoneSeconds(w.activity) !== null);
  if (weighted.length === 0) return { ...base, source: "none", label: null };
  const zoneSeconds: ZoneSeconds = [0, 0, 0, 0, 0];
  for (const w of weighted) w.zoneSeconds.forEach((v, i) => (zoneSeconds[i] = zoneSeconds[i]! + v));
  return {
    ...base,
    source: "activities",
    weightedActivities: weighted,
    zoneSeconds,
    label: ACTIVITIES_ONLY_LABEL,
  };
}
