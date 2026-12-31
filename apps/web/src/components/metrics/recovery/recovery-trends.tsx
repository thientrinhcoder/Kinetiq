import type { ScoreCalibration, TrendBucket, TrendRange } from "@kinetiq/contracts";
import { TrendChart } from "@/components/charts/trend-chart";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricTrends } from "@/lib/metrics/load-metrics";
import { RECOVERY_TREND_METRICS } from "./recovery-model";

export interface RecoveryTrendsProps {
  /** Ngày đang xem, là `end` của mọi xu hướng. */
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  calibration: ScoreCalibration;
  scenario: MockScenario;
}

/** Khung chờ: sáu thẻ biểu đồ ở trạng thái đang tải, cùng chiều cao thẻ thật. */
export function RecoveryTrendsPlaceholder({ today }: { today: string }) {
  return (
    <>
      {RECOVERY_TREND_METRICS.map((metric) => (
        <TrendChart key={metric} metric={metric} trend={null} today={today} />
      ))}
    </>
  );
}

/**
 * Sáu thẻ xu hướng của màn Hồi phục (docs/design/metrics-recovery.md mục 3), tải song song. Một chỉ số lỗi
 * thì chỉ thẻ đó hiện lỗi; ba thẻ đầu có dải nền cá nhân do API trả trong `baseline`.
 */
export async function RecoveryTrends({ date, today, range, bucket, calibration, scenario }: RecoveryTrendsProps) {
  const results = await loadMetricTrends({ metrics: RECOVERY_TREND_METRICS, range, bucket, end: date }, { scenario });
  return (
    <>
      {results.map((result) => (
        <TrendChart
          key={result.metric}
          metric={result.metric}
          trend={result.ok ? result.trend : null}
          error={!result.ok}
          calibration={calibration}
          today={today}
        />
      ))}
    </>
  );
}
