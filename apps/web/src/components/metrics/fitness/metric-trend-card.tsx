import type { MetricCode, ScoreCalibration, TrendBucket, TrendRange } from "@kinetiq/contracts";
import { TrendChart } from "@/components/charts/trend-chart";
import type { ChartHeadingLevel } from "@/components/charts/chart-frame";
import type { TrendReadoutDefault } from "@/components/charts/trend-figure";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricTrends } from "@/lib/metrics/load-metrics";

export interface MetricTrendCardProps {
  metric: MetricCode;
  /** Ngày đang xem, là `end` của xu hướng. */
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario: MockScenario;
  headingLevel?: ChartHeadingLevel;
  readoutDefault?: TrendReadoutDefault;
  calibration?: ScoreCalibration;
  /** Chú giải thêm dưới thẻ, ví dụ `Mục tiêu 8.000 bước`; bỏ trống thì không có. */
  footnote?: string | null;
}

function Footnote({ text }: { text?: string | null }) {
  return text ? <p className="px-1 text-caption text-text-muted">{text}</p> : null;
}

/** Khung chờ: thẻ biểu đồ đang tải cùng chiều cao thẻ thật. */
export function MetricTrendCardPlaceholder({
  metric,
  today,
  headingLevel,
}: Pick<MetricTrendCardProps, "metric" | "today" | "headingLevel">) {
  return <TrendChart metric={metric} trend={null} today={today} headingLevel={headingLevel} />;
}

/**
 * Một thẻ xu hướng tải riêng (`GET /api/metrics/trend`): đặt trong `Suspense` để các khối khác của màn hiện
 * trước khi xu hướng về. Lỗi gọi API chỉ làm thẻ này hiện trạng thái lỗi cùng chiều cao.
 */
export async function MetricTrendCard({
  metric,
  date,
  today,
  range,
  bucket,
  scenario,
  headingLevel,
  readoutDefault,
  calibration,
  footnote,
}: MetricTrendCardProps) {
  const [result] = await loadMetricTrends({ metrics: [metric], range, bucket, end: date }, { scenario });
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <TrendChart
        metric={metric}
        trend={result?.ok ? result.trend : null}
        error={!result?.ok}
        today={today}
        headingLevel={headingLevel}
        readoutDefault={readoutDefault}
        calibration={calibration}
      />
      <Footnote text={footnote} />
    </div>
  );
}
