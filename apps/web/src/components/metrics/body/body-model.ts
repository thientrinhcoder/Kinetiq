import { METRIC_CATALOG, type MetricCode, type MetricValue } from "@kinetiq/contracts";
import { EMPTY_VALUE } from "@/lib/format";
import { viewMetric } from "@/lib/metrics/metric-display";

/*
 * Mô hình thuần của màn Sinh hoạt và cơ thể (docs/design/metrics-body.md): các thẻ xu hướng theo mục và
 * chú giải thêm dưới thẻ (mục tiêu, tầng xuống, calo nghỉ) đọc từ mã giá trị đơn của màn.
 */

export interface BodyTrendCardSpec {
  metric: MetricCode;
  /** Mã cho chú giải thêm; chỉ hiện khi mã đó `ok`. */
  note?: { code: MetricCode; prefix: string };
  /** `latest`: chỉ số thưa (cân nặng), mặc định đọc lần đo gần nhất trong khoảng. */
  readoutDefault?: "end" | "latest";
}

/** Bảy thẻ Sinh hoạt; hai thẻ phút vận động mượn từ màn Strain qua xu hướng (không có trong `metrics` của màn). */
export const ACTIVITY_CARDS: readonly BodyTrendCardSpec[] = [
  { metric: "activity_day.steps", note: { code: "activity_day.steps_goal", prefix: "Mục tiêu" } },
  { metric: "activity_day.distance" },
  { metric: "activity_day.floors_up", note: { code: "activity_day.floors_down", prefix: "Tầng xuống" } },
  { metric: "activity_day.intensity_min.moderate" },
  { metric: "activity_day.intensity_min.vigorous" },
  { metric: "activity_day.kcal_active", note: { code: "activity_day.kcal_resting", prefix: "Calo nghỉ" } },
  { metric: "activity_day.kcal_total" },
];

/** Bốn thẻ cân nặng và thành phần cơ thể, đọc số lần cân gần nhất vì người dùng không cân mỗi ngày. */
export const BODY_CARDS: readonly BodyTrendCardSpec[] = [
  { metric: "body.weight", note: { code: "body.weight_goal", prefix: "Mục tiêu" }, readoutDefault: "latest" },
  { metric: "body.bmi", readoutDefault: "latest" },
  { metric: "body.fat_pct", readoutDefault: "latest" },
  { metric: "body.muscle", readoutDefault: "latest" },
];

export const WATER_CARD: BodyTrendCardSpec = { metric: "nutrition.water_ml", note: { code: "nutrition.water_goal_ml", prefix: "Mục tiêu" } };

/** Hai mã Garmin gói Personal không trả của màn. */
export const BODY_UNSUPPORTED_CODES = ["device.model", "device.battery"] as const satisfies readonly MetricCode[];

/** Bốn mã thành phần cơ thể khác, không có xu hướng. */
export const COMPOSITION_CODES = ["body.bone", "body.water_pct", "body.visceral_fat", "body.metabolic_age"] as const satisfies readonly MetricCode[];

/** `Mục tiêu 8.000 bước`; `null` khi mã không có số (không bịa số, không ghi 0). */
export function noteText(metrics: ReadonlyArray<MetricValue>, note: BodyTrendCardSpec["note"]): string | null {
  if (!note) return null;
  const shown = viewMetric(metrics, note.code);
  return shown.status === "ok" ? `${note.prefix} ${shown.full}` : null;
}

export interface CompositionCell {
  code: MetricCode;
  label: string;
  /** `—` khi ô `no_data`. */
  text: string;
}

/** Bốn ô thành phần cơ thể khác; `null` khi cả bốn không có số (thẻ ẩn). */
export function compositionCells(metrics: ReadonlyArray<MetricValue>): CompositionCell[] | null {
  const cells = COMPOSITION_CODES.map((code) => {
    const shown = viewMetric(metrics, code);
    return { code, label: METRIC_CATALOG[code].nameVi, text: shown.status === "ok" ? shown.full : EMPTY_VALUE, ok: shown.status === "ok" };
  });
  if (!cells.some((cell) => cell.ok)) return null;
  return cells.map(({ code, label, text }) => ({ code, label, text }));
}
