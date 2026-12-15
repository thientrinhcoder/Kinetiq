// Tác động thói quen (Spec §10.7): với mỗi mục nhật ký được xét, so Hồi phục, HRV và Giấc ngủ của sáng D + 1 giữa
// ngày D có mục và ngày D đã ghi nhật ký mà không có. Khoảng tin cậy 95% bằng bootstrap với PRNG có hạt giống cố định
// theo (người dùng, mục, ngày tính), nên cùng đầu vào luôn cho cùng kết quả. Hàm thuần, không I/O.
import {
  HABIT_IMPACT,
  HABIT_IMPACT_ITEM_KINDS,
  HABIT_METRICS,
  HABIT_METRIC_UNITS,
  type HabitImpact,
  type HabitImpactListResponse,
  type HabitMetric,
  type HabitMetricImpact,
  type JournalCategory,
  type JournalItemKind,
} from "@kinetiq/contracts";
import { dateOf, dayNumber } from "./day-index.js";
import { habitImpactSentence } from "./habit-impact-copy.js";

/** Khoá của mục "Ốm / mệt": là trạng thái, đã vào điểm trực tiếp nên không xét như thói quen. */
const SICK_KEY = "sick";

/** Mục nhật ký như đã lưu; hàm tự bỏ mục không được xét. */
export interface HabitImpactItemInput {
  id: string;
  /** Khoá mục có sẵn (`sick`, `zinc`…), `null` với mục riêng. */
  key: string | null;
  name: string;
  category: JournalCategory;
  kind: JournalItemKind;
  enabled: boolean;
  isPrivate: boolean;
  archived: boolean;
  /**
   * Ngày tạo mục `YYYY-MM-DD` theo giờ Việt Nam. Ngày `filled` trước ngày này không vào nhóm Không: lúc đó người dùng
   * chưa thể ghi mục. Nhóm Có không cần mốc này vì có entry tức là mục đã tồn tại.
   */
  createdOn: string;
}

/** Một ngày nhật ký đã có dòng; ngày không có dòng là chưa ghi. */
export interface HabitImpactDayInput {
  date: string;
  status: "filled" | "skipped";
}

/** Một entry: mục `itemId` có trong nhật ký ngày `date`. */
export interface HabitImpactEntryInput {
  date: string;
  itemId: string;
}

/** Số đo của một buổi sáng `date` (là D + 1 của nhật ký ngày D); `null` khi thiếu. */
export interface HabitImpactMorningInput {
  date: string;
  recovery: number | null;
  /** HRV đêm, ms. */
  hrv: number | null;
  sleep: number | null;
}

export interface HabitImpactsInput {
  userId: string;
  /** Ngày tính `YYYY-MM-DD` theo giờ Việt Nam; cửa sổ là 90 ngày kết thúc ở ngày này. */
  today: string;
  items: readonly HabitImpactItemInput[];
  days: readonly HabitImpactDayInput[];
  entries: readonly HabitImpactEntryInput[];
  /** Các buổi sáng trong `[from + 1, today + 1]`. */
  mornings: readonly HabitImpactMorningInput[];
}

const shift = (date: string, days: number): string => dateOf(dayNumber(date) + days);

/** Cửa sổ nhật ký `[from, to]` của ngày tính `today`; `today` sai dạng thì ném `RangeError`. */
export function habitImpactWindow(today: string): { from: string; to: string } {
  return { from: shift(today, -(HABIT_IMPACT.windowDays - 1)), to: today };
}

/** Mục được xét: đang bật, chưa lưu trữ, không riêng tư, không phải "Ốm / mệt", kiểu `check`, `dose` hoặc `quantity`. */
export function isHabitImpactItem(
  item: HabitImpactItemInput,
): item is HabitImpactItemInput & { kind: (typeof HABIT_IMPACT_ITEM_KINDS)[number] } {
  return (
    item.enabled &&
    !item.archived &&
    !item.isPrivate &&
    item.key !== SICK_KEY &&
    (HABIT_IMPACT_ITEM_KINDS as readonly string[]).includes(item.kind)
  );
}

/** FNV-1a 32 bit trên chuỗi UTF-16; đủ để rải hạt giống, không dùng cho bảo mật. */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Hạt giống của một chỉ số: từ người dùng, mục, ngày tính và tên chỉ số (mỗi chỉ số một dãy độc lập). */
export function habitImpactSeed(userId: string, itemId: string, today: string, metric: HabitMetric): number {
  return hash32(`${userId}|${itemId}|${today}|${metric}`);
}

const mean = (values: Float64Array): number => {
  let sum = 0;
  for (let i = 0; i < values.length; i++) sum += values[i]!;
  return sum / values.length;
};

/**
 * `rounds` hiệu trung bình của hai mẫu lấy lại có hoàn lại, đã sắp tăng. PRNG mulberry32 từ `seed` (mỗi lượt nhóm Có
 * lấy trước, nhóm Không lấy sau), viết thẳng trong vòng lặp vì đây là đoạn nóng nhất (60 mục × 3 chỉ số × 2.000
 * lượt × tới 90 mẫu).
 */
function bootstrapDiffs(withValues: Float64Array, withoutValues: Float64Array, seed: number, rounds: number): Float64Array {
  const diffs = new Float64Array(rounds);
  const nWith = withValues.length;
  const nWithout = withoutValues.length;
  let a = seed >>> 0;
  for (let r = 0; r < rounds; r++) {
    let sumWith = 0;
    for (let i = 0; i < nWith; i++) {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      sumWith += withValues[Math.floor((((t ^ (t >>> 14)) >>> 0) / 4_294_967_296) * nWith)]!;
    }
    let sumWithout = 0;
    for (let i = 0; i < nWithout; i++) {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      sumWithout += withoutValues[Math.floor((((t ^ (t >>> 14)) >>> 0) / 4_294_967_296) * nWithout)]!;
    }
    diffs[r] = sumWith / nWith - sumWithout / nWithout;
  }
  return diffs.sort();
}

/** Phân vị `p` của dãy đã sắp tăng, nội suy tuyến tính. */
function quantile(sorted: Float64Array, p: number): number {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

/**
 * Δ = trung bình(Có) − trung bình(Không) và khoảng tin cậy 95% theo phân vị 2,5 và 97,5 của 2.000 lần bootstrap.
 * Số đã làm tròn một chữ số thập phân; trạng thái xét trên số đã làm tròn để số trả về luôn khớp trạng thái.
 */
export function bootstrapDelta(
  withValues: Float64Array,
  withoutValues: Float64Array,
  seed: number,
  rounds: number = HABIT_IMPACT.bootstrapRounds,
): { delta: number; ci95: [number, number] } {
  const diffs = bootstrapDiffs(withValues, withoutValues, seed, rounds);
  return {
    delta: round1(mean(withValues) - mean(withoutValues)),
    ci95: [round1(quantile(diffs, 0.025)), round1(quantile(diffs, 0.975))],
  };
}

function metricImpact(
  metric: HabitMetric,
  withValues: number[],
  withoutValues: number[],
  seed: number,
): HabitMetricImpact {
  const counts = { withCount: withValues.length, withoutCount: withoutValues.length, unit: HABIT_METRIC_UNITS[metric] };
  if (counts.withCount < HABIT_IMPACT.minSamples || counts.withoutCount < HABIT_IMPACT.minSamples) {
    return { status: "insufficient", ...counts };
  }
  const { delta, ci95 } = bootstrapDelta(Float64Array.from(withValues), Float64Array.from(withoutValues), seed);
  const [low, high] = ci95;
  const excludesZero = low > 0 || high < 0;
  if (!excludesZero || Math.abs(delta) < HABIT_IMPACT.thresholds[metric]) return { status: "unclear", ...counts };
  return { status: "clear", ...counts, delta, ci95 };
}

/** Chỉ số rõ nhất: |Δ| chuẩn hoá theo ngưỡng lớn nhất; hoà thì theo thứ tự Hồi phục, HRV, Giấc ngủ. */
export function strongestClearMetric(metrics: HabitImpact["metrics"]): HabitMetric | null {
  let best: HabitMetric | null = null;
  let bestScore = 0;
  for (const metric of HABIT_METRICS) {
    const m = metrics[metric];
    if (m.status !== "clear") continue;
    const score = Math.abs(m.delta) / HABIT_IMPACT.thresholds[metric];
    if (score > bestScore) {
      best = metric;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Tác động thói quen của mọi mục được xét trong 90 ngày kết thúc ở `today`, giữ thứ tự mục đầu vào.
 * - Nhóm Có: ngày `filled` có entry của mục. Nhóm Không: ngày `filled` không có entry của mục. Ngày `skipped` hoặc
 *   chưa ghi không vào nhóm nào.
 * - Mỗi chỉ số lấy số đo của sáng D + 1; sáng đó thiếu số đo của chỉ số nào thì bỏ mẫu đó cho riêng chỉ số đó.
 * - Dưới 5 mẫu một nhóm: `insufficient`; đủ mẫu mà khoảng tin cậy chứa 0 hoặc |Δ| dưới ngưỡng: `unclear`; còn lại `clear`.
 */
export function habitImpacts(input: HabitImpactsInput): HabitImpactListResponse {
  const { from, to } = habitImpactWindow(input.today);
  const inWindow = (date: string) => date >= from && date <= to;

  const filledDates = input.days
    .filter((d) => d.status === "filled" && inWindow(d.date))
    .map((d) => d.date)
    .sort();
  const filled = new Set(filledDates);

  const datesByItem = new Map<string, Set<string>>();
  for (const entry of input.entries) {
    if (!filled.has(entry.date)) continue;
    let dates = datesByItem.get(entry.itemId);
    if (!dates) datesByItem.set(entry.itemId, (dates = new Set()));
    dates.add(entry.date);
  }

  // Số đo của sáng D + 1, đánh theo ngày nhật ký D.
  const morningOf = new Map(input.mornings.map((m) => [m.date, m]));
  const nextMorning = new Map(filledDates.map((d) => [d, morningOf.get(shift(d, 1))]));

  const items: HabitImpact[] = [];
  for (const item of input.items) {
    if (!isHabitImpactItem(item)) continue;
    const withDates = datesByItem.get(item.id) ?? new Set<string>();
    let withoutDays = 0;
    const values = Object.fromEntries(HABIT_METRICS.map((m) => [m, { with: [] as number[], without: [] as number[] }])) as Record<
      HabitMetric,
      { with: number[]; without: number[] }
    >;
    for (const date of filledDates) {
      const group = withDates.has(date) ? "with" : date >= item.createdOn ? "without" : null;
      if (group === null) continue;
      if (group === "without") withoutDays++;
      const morning = nextMorning.get(date);
      if (!morning) continue;
      for (const metric of HABIT_METRICS) {
        const value = morning[metric];
        if (value !== null && Number.isFinite(value)) values[metric][group].push(value);
      }
    }
    const metrics = Object.fromEntries(
      HABIT_METRICS.map((metric) => [
        metric,
        metricImpact(metric, values[metric].with, values[metric].without, habitImpactSeed(input.userId, item.id, input.today, metric)),
      ]),
    ) as HabitImpact["metrics"];
    const strongest = strongestClearMetric(metrics);
    const top = strongest ? metrics[strongest] : null;
    items.push({
      itemId: item.id,
      name: item.name,
      category: item.category,
      kind: item.kind,
      withCount: withDates.size,
      withoutCount: withoutDays,
      metrics,
      sentence:
        strongest && top?.status === "clear"
          ? habitImpactSentence({
              name: item.name,
              metric: strongest,
              delta: top.delta,
              withCount: top.withCount,
              withoutCount: top.withoutCount,
            })
          : null,
    });
  }

  return { windowDays: HABIT_IMPACT.windowDays, from, to, items };
}
