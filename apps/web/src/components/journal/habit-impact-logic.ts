import {
  HABIT_IMPACT,
  HABIT_IMPACT_ITEM_KINDS,
  HABIT_METRICS,
  type HabitImpact,
  type HabitImpactStatus,
  type HabitMetric,
  type HabitMetricImpact,
  type HabitMetricUnit,
  type JournalItem,
} from "@kinetiq/contracts";
import { formatDate, formatNumber, formatTime } from "@/lib/format";
import { fullDate, shortDate, SICK_ITEM_KEY } from "./journal-logic";

/*
 * Chữ và thứ tự của màn Thói quen và sức khoẻ (docs/design/habit-impact.md). Mọi câu chỉ nói "liên quan tới",
 * "đi kèm", "cao hơn/thấp hơn"; không bao giờ nói nhân quả. Câu `sentence` do API dựng, màn hiện nguyên văn.
 */

/** Từ ngụ ý nhân quả, cấm trong mọi chữ của màn (luật câu chữ của tác động thói quen). */
export const FORBIDDEN_CAUSAL_WORDS = ["gây ra", "làm cho", "do", "vì", "khiến"] as const;

/** Có từ cấm nào không, khớp theo ranh giới chữ Unicode để `độ`, `dò` không bị tính là `do`. */
export function hasCausalWording(text: string): boolean {
  const lower = text.toLocaleLowerCase("vi");
  return FORBIDDEN_CAUSAL_WORDS.some((word) =>
    new RegExp(`(?<![\\p{L}\\p{M}])${word}(?![\\p{L}\\p{M}])`, "u").test(lower),
  );
}

export const HABIT_IMPACT_HREF = "/nhat-ky/thoi-quen";
export const HABIT_IMPACT_TITLE = "Thói quen và sức khoẻ";

export const HABIT_METRIC_LABELS: Record<HabitMetric, string> = {
  recovery: "Hồi phục",
  hrv: "HRV",
  sleep: "Giấc ngủ",
};

const UNIT_LABELS: Record<HabitMetricUnit, string> = { point: "điểm", ms: "ms" };

export const HABIT_STATUS_LABELS: Record<HabitImpactStatus, string> = {
  clear: "Có liên quan rõ",
  unclear: "Chưa thấy liên quan rõ",
  insufficient: "Đang thu thập",
};

export const UNCLEAR_DESCRIPTION =
  "Đã đủ số lần để so, nhưng chênh lệch của cả ba chỉ số còn nằm trong mức dao động thường ngày.";

const MIN_SAMPLES = HABIT_IMPACT.minSamples;

/** `Có 7 lần · Không 21 lần`: số ngày nhật ký của nhóm Có và nhóm Không trong cửa sổ. */
export function habitCountsLabel(withCount: number, withoutCount: number): string {
  return `Có ${formatNumber(withCount)} lần · Không ${formatNumber(withoutCount)} lần`;
}

/** Trạng thái của cả thẻ: `clear` khi có chỉ số rõ, `unclear` khi có chỉ số đủ mẫu, còn lại `insufficient`. */
export function habitCardStatus(item: Pick<HabitImpact, "metrics">): HabitImpactStatus {
  const statuses = HABIT_METRICS.map((metric) => item.metrics[metric].status);
  if (statuses.includes("clear")) return "clear";
  if (statuses.includes("unclear")) return "unclear";
  return "insufficient";
}

/** Độ rõ của thẻ: |Δ| chia ngưỡng của chỉ số rõ nhất; 0 khi không có chỉ số rõ. */
function clearStrength(item: HabitImpact): number {
  let best = 0;
  for (const metric of HABIT_METRICS) {
    const m = item.metrics[metric];
    if (m.status === "clear") best = Math.max(best, Math.abs(m.delta) / HABIT_IMPACT.thresholds[metric]);
  }
  return best;
}

const STATUS_RANK: Record<HabitImpactStatus, number> = { clear: 0, unclear: 1, insufficient: 2 };

/**
 * Thứ tự thẻ: `clear` (rõ nhất trước), `unclear`, rồi `insufficient` (còn thiếu ít lần trước). Cùng hạng thì giữ thứ
 * tự API trả (thứ tự danh mục).
 */
export function sortHabitImpacts(items: readonly HabitImpact[]): HabitImpact[] {
  return items
    .map((item, index) => ({ item, index, status: habitCardStatus(item) }))
    .sort((a, b) => {
      const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      if (rank !== 0) return rank;
      if (a.status === "clear") {
        const diff = clearStrength(b.item) - clearStrength(a.item);
        if (diff !== 0) return diff;
      }
      if (a.status === "insufficient") {
        const diff = habitProgress(a.item).missing - habitProgress(b.item).missing;
        if (diff !== 0) return diff;
      }
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

export type HabitMetricView =
  | {
      status: "clear";
      direction: "up" | "down";
      /** `Cao hơn 7 điểm`, `Thấp hơn 6 ms`. */
      headline: string;
      /** `Khoảng tin cậy 95%: 3 đến 11 điểm · 12 lần có, 41 lần không`. */
      detail: string;
    }
  | { status: "unclear"; headline: string }
  | { status: "insufficient"; headline: string };

/** Chữ của một dòng chỉ số. Chỉ `clear` có số Δ; hai trạng thái còn lại không mang số đo nào. */
export function habitMetricView(m: HabitMetricImpact): HabitMetricView {
  switch (m.status) {
    case "clear": {
      const unit = UNIT_LABELS[m.unit];
      const [low, high] = m.ci95;
      return {
        status: "clear",
        direction: m.delta > 0 ? "up" : "down",
        headline: `${m.delta > 0 ? "Cao hơn" : "Thấp hơn"} ${formatNumber(Math.abs(m.delta))} ${unit}`,
        detail:
          `Khoảng tin cậy 95%: ${formatNumber(low)} đến ${formatNumber(high)} ${unit} · ` +
          `${formatNumber(m.withCount)} lần có, ${formatNumber(m.withoutCount)} lần không`,
      };
    }
    case "unclear":
      return { status: "unclear", headline: HABIT_STATUS_LABELS.unclear };
    case "insufficient": {
      const have = Math.min(m.withCount, m.withoutCount, MIN_SAMPLES);
      return { status: "insufficient", headline: `${formatNumber(have)}/${MIN_SAMPLES} lần` };
    }
  }
}

export interface HabitProgress {
  /** Nhóm đang thiếu: Có trước, rồi Không. */
  group: "with" | "without";
  /** Số lần đã có của nhóm đó, tối đa 5. */
  value: number;
  max: number;
  /** Tổng số lần còn thiếu của hai nhóm, để xếp thẻ. */
  missing: number;
  /** `Cần ít nhất 5 lần có Kẽm để so`. */
  label: string;
  /** `3/5 lần`. */
  valueText: string;
  /** `Kẽm: 3 trên 5 lần có`. */
  ariaLabel: string;
}

/**
 * Tiến độ của thẻ `insufficient`. Số lần lấy theo chỉ số gần đủ nhất (sáng hôm sau thiếu số đo thì không tính),
 * không bao giờ vượt số ngày ở hàng đầu thẻ.
 */
export function habitProgress(item: HabitImpact): HabitProgress {
  const withN = Math.min(MIN_SAMPLES, Math.max(...HABIT_METRICS.map((metric) => item.metrics[metric].withCount)));
  const withoutN = Math.min(MIN_SAMPLES, Math.max(...HABIT_METRICS.map((metric) => item.metrics[metric].withoutCount)));
  const missing = MIN_SAMPLES - withN + (MIN_SAMPLES - withoutN);
  const group = withN < MIN_SAMPLES || withoutN >= MIN_SAMPLES ? "with" : "without";
  const value = group === "with" ? withN : withoutN;
  return {
    group,
    value,
    max: MIN_SAMPLES,
    missing,
    label:
      group === "with"
        ? `Cần ít nhất ${MIN_SAMPLES} lần có ${item.name} để so`
        : `Cần ít nhất ${MIN_SAMPLES} ngày không ghi ${item.name} để so`,
    valueText: `${formatNumber(value)}/${MIN_SAMPLES} lần`,
    ariaLabel: `${item.name}: ${formatNumber(value)} trên ${MIN_SAMPLES} lần ${group === "with" ? "có" : "không"}`,
  };
}

/** `16/09–14/12/2026`; khác năm thì ghi năm ở cả hai đầu. */
export function windowRangeLabel(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${sameYear ? shortDate(from) : fullDate(from)}–${fullDate(to)}`;
}

/** Mô tả dưới tiêu đề màn. */
export function habitImpactIntro(windowDays: number, from: string, to: string): string {
  return (
    `So Hồi phục, HRV và Giấc ngủ sáng hôm sau giữa ngày có và ngày không có thói quen, trong ` +
    `${formatNumber(windowDays)} ngày (${windowRangeLabel(from, to)}). Đây là liên quan, không phải nguyên nhân. ` +
    `Mục riêng tư không được phân tích.`
  );
}

/** Chân màn: giờ nhận phản hồi (tính khi đọc nên API không trả mốc tính). */
export function computedAtLabel(at: Date): string {
  return `Tính lúc ${formatTime(at)}, ${formatDate(at)}. Kết quả đổi khi bạn ghi thêm nhật ký.`;
}

/** Mô tả của dòng lối vào trong `/nhat-ky`. */
export function habitEntryDescription(items: readonly HabitImpact[]): string {
  const statuses = items.map(habitCardStatus);
  const clear = statuses.filter((status) => status === "clear").length;
  if (clear > 0) return `${formatNumber(clear)} thói quen có liên quan rõ`;
  if (statuses.includes("unclear")) return "Chưa thấy thói quen nào liên quan rõ";
  return "Chưa có thói quen nào đủ dữ liệu";
}

export type HabitImpactEmptyKind = "no-journal" | "all-private";

/**
 * Màn có gì để so không. Trống khi không có mục nào được xét, hoặc chưa có ngày nhật ký nào trong cửa sổ.
 * Khi không có mục được xét mà mọi mục đang ghi (bật, chưa lưu trữ, đúng kiểu) đều riêng tư thì nói rõ lý do.
 * `catalog = null` khi chưa đọc được danh mục: dùng câu trống chung.
 */
export function habitImpactEmptyKind(
  items: readonly HabitImpact[],
  catalog: readonly JournalItem[] | null,
): HabitImpactEmptyKind | null {
  if (items.length > 0) {
    return items.every((item) => item.withCount === 0 && item.withoutCount === 0) ? "no-journal" : null;
  }
  const tracked = (catalog ?? []).filter(
    (item) =>
      item.enabled &&
      !item.archived &&
      item.key !== SICK_ITEM_KEY &&
      (HABIT_IMPACT_ITEM_KINDS as readonly string[]).includes(item.kind),
  );
  return tracked.length > 0 && tracked.every((item) => item.isPrivate) ? "all-private" : "no-journal";
}

export const HABIT_EMPTY_TITLE = "Chưa có nhật ký để so sánh";
export const HABIT_EMPTY_DESCRIPTIONS: Record<HabitImpactEmptyKind, string> = {
  "no-journal": `Ghi nhật ký mỗi tối. Khi một thói quen có ít nhất ${MIN_SAMPLES} lần có và ${MIN_SAMPLES} lần không, Kinetiq bắt đầu so với sáng hôm sau.`,
  "all-private": "Các mục bạn đang ghi đều là riêng tư nên không được phân tích.",
};
