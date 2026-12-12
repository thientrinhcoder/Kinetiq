import type { DetailGroupSpec } from "./metric-detail-groups";

/** Bốn nhóm chi tiết của màn Giấc ngủ theo đúng thứ tự (docs/design/metrics-sleep.md mục 2.5). */
export const SLEEP_DETAIL_GROUPS: ReadonlyArray<DetailGroupSpec> = [
  {
    title: "Thời gian ngủ",
    rows: [
      { code: "sleep.start" },
      { code: "sleep.end" },
      { code: "sleep.awake_count" },
      { code: "sleep.unmeasurable" },
      { code: "circadian.last_midpoint" },
      { code: "sleep.consistency" },
      { code: "sleep.restorative_pct" },
    ],
  },
  {
    title: "Cơ thể khi ngủ",
    rows: [
      { code: "sleep.hr_avg" },
      { code: "sleep.resp_avg" },
      { code: "sleep.resp_min" },
      { code: "sleep.resp_max" },
      { code: "sleep.spo2_avg" },
      { code: "sleep.spo2_min" },
      { code: "sleep.spo2_max" },
      { code: "sleep.spo2_hr_avg" },
      { code: "sleep.breathing_disruption" },
      { code: "sleep.stress_avg" },
    ],
  },
  {
    title: "Số của Garmin để đối chiếu",
    rows: [
      { code: "sleep.vendor_score" },
      { code: "sleep_need.vendor_baseline" },
      { code: "sleep_need.vendor_actual" },
      { code: "circadian.optimal_window" },
      { code: "circadian.alignment_status" },
    ],
  },
  {
    title: "Garmin không cung cấp",
    description: "Gói Garmin Personal không trả các chỉ số này.",
    rows: [{ code: "sleep.hypnogram" }],
  },
];

/** Sáu thẻ xu hướng của màn Giấc ngủ theo đúng thứ tự (mục 2.4). */
export const SLEEP_TREND_METRICS = [
  "sleep.score",
  "sleep.asleep",
  "sleep.debt",
  "sleep.start",
  "sleep.resp_avg",
  "sleep.spo2_avg",
] as const;
