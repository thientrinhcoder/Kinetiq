import type { MetricCode, ScoreCalibration, TrendBucket, TrendRange } from "@kinetiq/contracts";
import { TrendChart } from "@/components/charts/trend-chart";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricTrends } from "@/lib/metrics/load-metrics";

/**
 * Thẻ xu hướng của màn Strain (docs/design/metrics-strain.md mục 1.5). Thẻ `Tỷ lệ tải 7/28 ngày` chỉ có khi
 * `load.acwr` của màn có số (đủ 28 ngày); không thì không dựng thẻ, không giữ chỗ.
 */
export function strainTrendMetrics(withAcwr: boolean): MetricCode[] {
  return [
    "strain.day",
    "load.acute",
    ...(withAcwr ? (["load.acwr"] as const) : []),
    "activity_day.intensity_min.vigorous",
  ];
}

interface StrainTrendCardsProps {
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  calibration: ScoreCalibration;
  withAcwr: boolean;
  scenario?: MockScenario;
}

export async function StrainTrendCards({ date, today, range, bucket, calibration, withAcwr, scenario }: StrainTrendCardsProps) {
  const results = await loadMetricTrends({ metrics: strainTrendMetrics(withAcwr), range, bucket, end: date }, { scenario });
  return (
    <>
      {results.map((result) =>
        result.ok ? (
          <TrendChart key={result.metric} metric={result.metric} trend={result.trend} calibration={calibration} today={today} />
        ) : (
          <TrendChart key={result.metric} metric={result.metric} trend={null} error today={today} />
        ),
      )}
    </>
  );
}

export function StrainTrendCardsFallback({ today, calibration, withAcwr }: Pick<StrainTrendCardsProps, "today" | "calibration" | "withAcwr">) {
  return (
    <>
      {strainTrendMetrics(withAcwr).map((metric) => (
        <TrendChart key={metric} metric={metric} trend={null} calibration={calibration} today={today} />
      ))}
    </>
  );
}
