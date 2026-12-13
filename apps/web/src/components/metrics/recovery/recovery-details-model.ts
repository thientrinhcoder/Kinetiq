import type { MetricCode } from "@kinetiq/contracts";

export interface RecoveryDetailGroup {
  title: string;
  /** Mô tả nhóm dưới tiêu đề. */
  note?: string;
  codes: readonly MetricCode[];
}

/** Năm nhóm chi tiết của màn Hồi phục theo thứ tự thiết kế (mục 6); nhóm cuối luôn hiện. */
export const RECOVERY_DETAIL_GROUPS: readonly RecoveryDetailGroup[] = [
  { title: "HRV", codes: ["hrv.night_5min_high", "hrv.vendor_weekly_avg", "hrv.vendor_baseline", "hrv.vendor_status"] },
  { title: "Nhịp tim nghỉ", codes: ["hr.resting_7d"] },
  { title: "SpO2", codes: ["spo2.day_avg", "spo2.day_min", "spo2.latest", "spo2.sleep_avg", "spo2.avg_7d"] },
  { title: "Nhịp thở ban ngày", codes: ["resp.day_avg", "resp.day_min", "resp.day_max"] },
  {
    title: "Garmin không cung cấp",
    note: "Gói Garmin Personal không trả các chỉ số này.",
    codes: ["recovery.skin_temp", "fitness.training_readiness", "recovery.vendor_recovery_time"],
  },
];
