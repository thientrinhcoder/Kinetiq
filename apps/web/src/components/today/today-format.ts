import type { MetricTile, TodayActivity } from "@kinetiq/contracts";
import { EMPTY_VALUE, MINUS_SIGN, formatDelta, formatDuration, formatNumber, formatRange, formatTime } from "@/lib/format";

/*
 * Định dạng riêng cho màn Hôm nay (docs/design/today-screen.md mục 6): ô chỉ số và dòng hoạt động.
 * Số, thời lượng, giờ dùng lại `@/lib/format`; ở đây chỉ ghép chúng theo từng ô.
 */

export type MetricKey = MetricTile["key"];

export const METRIC_LABELS: Record<MetricKey, string> = {
  hrv_night: "HRV đêm",
  resting_hr: "Nhịp tim nghỉ",
  sleep_duration: "Thời lượng ngủ",
  steps: "Số bước",
  stress: "Căng thẳng",
  calories: "Calo",
  heart_rate: "Nhịp tim trong ngày",
  vo2max: "VO2 max",
  fitness_age: "Tuổi thể lực",
};

/** Nhãn mức stress của Garmin sang tiếng Việt; hậu tố `_awake` (mức xếp khi chỉ có dữ liệu lúc thức) bỏ đi. */
const STRESS_QUALIFIER_LABELS: Record<string, string> = {
  calm: "Thư giãn",
  balanced: "Cân bằng",
  stressful: "Căng thẳng",
  very_stressful: "Rất căng thẳng",
};

/** Nhãn mức stress tiếng Việt; mã lạ hoặc `null` thì `null` (không đoán nhãn). */
export function stressQualifierLabel(qualifier: string | null): string | null {
  if (qualifier === null) return null;
  return STRESS_QUALIFIER_LABELS[qualifier.replace(/_awake$/, "")] ?? null;
}

/** Đơn vị hiển thị cạnh số; thời lượng ngủ đã mang đơn vị trong chuỗi `7g12p` nên không có. */
const METRIC_UNIT_LABELS: Record<MetricTile["unit"], string | undefined> = {
  ms: "ms",
  bpm: "bpm",
  min: undefined,
  steps: "bước",
  kcal: "kcal",
  level: undefined,
  ml_kg_min: "ml/kg/ph",
  years: "tuổi",
};

export const DELTA_SUFFIX = " so với nền";

/** Chênh lệch thời lượng có dấu: `+12p`, `−1g05p`; 0 phút không dấu. Không hợp lệ → `—`. */
export function formatDurationDelta(minutes: number | null | undefined): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return EMPTY_VALUE;
  const rounded = Math.round(minutes);
  if (rounded === 0) return formatDuration(0);
  return `${rounded > 0 ? "+" : MINUS_SIGN}${formatDuration(Math.abs(rounded))}`;
}

export interface MetricTileDisplay {
  label: string;
  /** `null` khi chưa có số đo (ô hiện `—` kèm chữ ẩn). */
  value: string | null;
  unit?: string;
  /** `null` khi chưa có nền hoặc chưa có số đo. */
  delta: string | null;
  /** Dòng phụ của ô không so với nền: mức stress `Cân bằng`, `Vận động 640 kcal`; `null` khi không có. */
  detail: string | null;
}

/** `2026-11-29` → `29/11`; chuỗi không đúng dạng ngày thì `null`. */
function dayMonth(isoDate: string): string | null {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(isoDate);
  return match ? `${match[2]}/${match[1]}` : null;
}

export function describeMetricTile(tile: MetricTile): MetricTileDisplay {
  const unit = METRIC_UNIT_LABELS[tile.unit];
  const label = METRIC_LABELS[tile.key];
  if (tile.key === "heart_rate") {
    // Khoảng thấp nhất–cao nhất; thiếu một đầu thì cả ô là chưa có số.
    const hasRange = tile.value !== null && tile.secondaryValue !== null;
    return { label, value: hasRange ? formatRange(tile.value, tile.secondaryValue) : null, unit, delta: null, detail: null };
  }
  if (tile.key === "vo2max" || tile.key === "fitness_age") {
    // Hai số Garmin tính lại thưa: số gần nhất kèm ngày của nó khi không phải ngày đang xem, không so với nền.
    if (tile.value === null) return { label, value: null, unit, delta: null, detail: null };
    const asOf = tile.asOfDate === null ? null : dayMonth(tile.asOfDate);
    if (tile.key === "vo2max") {
      return { label, value: formatNumber(tile.value, { fractionDigits: 1 }), unit, delta: null, detail: asOf === null ? null : `Cập nhật ${asOf}` };
    }
    const parts = [
      tile.secondaryValue === null ? null : `Tuổi thật ${formatNumber(tile.secondaryValue)}`,
      asOf === null ? null : `cập nhật ${asOf}`,
    ].filter((part): part is string => part !== null);
    return { label, value: formatNumber(tile.value), unit, delta: null, detail: parts.length === 0 ? null : parts.join(" · ") };
  }
  if (tile.key === "calories" || tile.key === "stress") {
    const value = tile.value === null ? null : formatNumber(tile.value);
    const detail =
      tile.value === null
        ? null
        : tile.key === "calories"
          ? tile.secondaryValue === null
            ? null
            : `Vận động ${formatNumber(tile.secondaryValue)} kcal`
          : stressQualifierLabel(tile.qualifier);
    return { label, value, unit, delta: null, detail };
  }
  const value = tile.value === null ? null : tile.unit === "min" ? formatDuration(tile.value) : formatNumber(tile.value);
  let delta: string | null = null;
  if (tile.value !== null && tile.deltaFromBaseline !== null) {
    const body = tile.unit === "min" ? formatDurationDelta(tile.deltaFromBaseline) : formatDelta(tile.deltaFromBaseline, unit);
    delta = `${body}${DELTA_SUFFIX}`;
  }
  return { label, value, unit, delta, detail: null };
}

/** Thời lượng đọc thành lời: 45 → `45 phút`, 65 → `1 giờ 5 phút`, 120 → `2 giờ`. */
export function spokenDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} phút`;
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}

export function formatActivityStrain(strain: TodayActivity["strain"]): string {
  return strain === null ? EMPTY_VALUE : formatNumber(strain, { fractionDigits: 1 });
}

/** `06:10 · 45p`; có `prefix` (loại buổi tập khi buổi có tên) thì đứng đầu. */
export function formatActivityMeta(activity: TodayActivity, prefix?: string): string {
  const parts = [formatTime(new Date(activity.startAt)), formatDuration(activity.durationMin)];
  if (prefix) parts.unshift(prefix);
  return parts.join(" · ");
}

/** Câu cho trình đọc màn hình: `Chạy bộ, bắt đầu 06:10, 45 phút, Strain 11,4.` */
export function spokenActivity(activity: TodayActivity, title: string): string {
  const strain =
    activity.strain === null ? "chưa có điểm Strain" : `Strain ${formatActivityStrain(activity.strain)}`;
  return `${title}, bắt đầu ${formatTime(new Date(activity.startAt))}, ${spokenDuration(activity.durationMin)}, ${strain}.`;
}
