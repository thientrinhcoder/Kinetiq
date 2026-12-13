import type { MetricCode } from "@kinetiq/contracts";
import type { DetailGroupSpec } from "@/components/metrics/sleep/metric-detail-groups";
import { DISTANCE_ACTIVITY_TYPES } from "./activity-labels";

/** Sáu ô số của thẻ tóm tắt theo loại buổi (docs/design/metrics-strain.md mục 2.1). */
export function summaryCodes(type: string): MetricCode[] {
  if (DISTANCE_ACTIVITY_TYPES.has(type)) {
    return ["workout.duration", "workout.distance", "workout.speed_avg", "workout.hr_avg", "workout.kcal", "workout.te_aerobic"];
  }
  if (type === "strength_training") {
    return ["workout.duration", "workout.muscular_load", "workout.hr_avg", "workout.hr_max", "workout.kcal", "workout.te_aerobic"];
  }
  return ["workout.duration", "workout.hr_avg", "workout.hr_max", "workout.kcal", "workout.te_aerobic", "workout.intensity_min.vigorous"];
}

const GROUPS: ReadonlyArray<{ title: string; rows: ReadonlyArray<{ code: MetricCode; hint?: string }> }> = [
  { title: "Thời gian", rows: [{ code: "workout.duration" }, { code: "workout.moving" }, { code: "workout.elapsed" }] },
  {
    title: "Tốc độ và quãng đường",
    rows: [{ code: "workout.distance" }, { code: "workout.speed_avg" }, { code: "workout.speed_max" }, { code: "workout.gap" }],
  },
  {
    title: "Nhịp tim",
    rows: [{ code: "workout.hr_avg" }, { code: "workout.hr_max" }, { code: "workout.hr_min" }, { code: "workout.recovery_hr" }],
  },
  {
    title: "Công suất và guồng chân",
    rows: [
      { code: "workout.power_avg" },
      { code: "workout.power_max" },
      { code: "workout.power_norm" },
      { code: "workout.cadence_avg" },
      { code: "workout.cadence_max" },
    ],
  },
  {
    title: "Động lực chạy",
    rows: [
      { code: "workout.running_dynamics.ground_contact" },
      { code: "workout.running_dynamics.vertical_oscillation" },
      { code: "workout.running_dynamics.vertical_ratio" },
      { code: "workout.running_dynamics.stride_length" },
    ],
  },
  {
    title: "Độ cao",
    rows: [{ code: "workout.elevation_gain" }, { code: "workout.elevation_loss" }, { code: "workout.elevation_min" }, { code: "workout.elevation_max" }],
  },
  {
    title: "Hiệu quả tập",
    rows: [
      { code: "workout.te_aerobic" },
      { code: "workout.te_anaerobic" },
      { code: "workout.te_label" },
      { code: "workout.vendor_load" },
      { code: "workout.impact_load" },
      { code: "workout.muscular_load" },
      { code: "workout.intensity_min.moderate" },
      { code: "workout.intensity_min.vigorous" },
    ],
  },
  { title: "Sức bền", rows: [{ code: "workout.stamina_begin" }, { code: "workout.stamina_end" }, { code: "workout.stamina_min" }] },
  {
    title: "Năng lượng và môi trường",
    rows: [
      { code: "workout.kcal" },
      { code: "workout.kcal_bmr" },
      { code: "workout.water_loss_est" },
      { code: "workout.body_battery_delta" },
      { code: "workout.temp_avg" },
      { code: "workout.temp_min" },
      { code: "workout.temp_max" },
    ],
  },
  {
    title: "Cảm nhận",
    rows: [
      { code: "workout.rpe", hint: "Thang 1–10" },
      { code: "workout.feel", hint: "Thang 0–100" },
    ],
  },
];

/**
 * Các nhóm chi tiết theo đúng thứ tự (mục 2.4). Mã đã ở thẻ tóm tắt không lặp lại; nhóm còn trống sau khi
 * bỏ thì không dựng. Nhóm mà mọi mã `no_data` thu thành một dòng `Không có dữ liệu cho buổi tập này`.
 */
export function detailGroups(type: string): DetailGroupSpec[] {
  const inSummary = new Set<MetricCode>(summaryCodes(type));
  return GROUPS.map((group) => ({
    title: group.title,
    emptyText: "Không có dữ liệu cho buổi tập này",
    rows: group.rows.filter((row) => !inSummary.has(row.code)),
  })).filter((group) => group.rows.length > 0);
}
