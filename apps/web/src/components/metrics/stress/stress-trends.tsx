import type { MetricCode, ScoreCalibration, TrendBucket, TrendRange, TrendResponse } from "@kinetiq/contracts";
import { Suspense } from "react";
import { TrendChart } from "@/components/charts/trend-chart";
import { MetricsTrendsSection } from "@/components/metrics/frame";
import { type MockScenario } from "@/lib/data-source";
import { loadMetricTrend } from "@/lib/metrics/load-metrics";

interface TrendSpec {
  metric: MetricCode;
  /** Tiêu đề thẻ; bỏ trống thì dùng tên danh mục (đã có `(Garmin)`). */
  title?: string;
  /** Số của Kinetiq tính từ nhịp tim: thẻ mang chữ `Ước tính từ nhịp tim`. */
  estimated?: boolean;
  /** Căng thẳng có giai đoạn học nền 14 ngày. */
  learnsBaseline?: boolean;
}

/** Sáu thẻ xu hướng, đúng thứ tự của màn. */
const TRENDS: ReadonlyArray<TrendSpec> = [
  { metric: "stress.self_avg", title: "Căng thẳng", estimated: true, learnsBaseline: true },
  { metric: "stress.self_sleep_avg", title: "Căng thẳng khi ngủ", estimated: true, learnsBaseline: true },
  { metric: "stress.avg" },
  { metric: "energy.self_wake" },
  { metric: "energy.self_bed" },
  { metric: "energy.vendor_max" },
];

interface TrendCardProps extends Omit<StressTrendsProps, "range"> {
  spec: TrendSpec;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
}

/** Một thẻ xu hướng tự nạp dữ liệu; lỗi chỉ làm hỏng thẻ này, các thẻ khác vẫn vẽ. */
async function StressTrendCard({ spec, range, bucket, date, today, scenario, calibration }: TrendCardProps) {
  let trend: TrendResponse | null = null;
  let failed = false;
  try {
    trend = await loadMetricTrend({ metric: spec.metric, range, bucket, end: date }, { scenario });
  } catch {
    failed = true;
  }
  return (
    <TrendCard
      spec={spec}
      trend={trend}
      error={failed}
      today={today}
      calibration={spec.learnsBaseline ? calibration : undefined}
    />
  );
}

interface TrendCardViewProps {
  spec: TrendSpec;
  trend: TrendResponse | null;
  error?: boolean;
  today: string;
  calibration?: ScoreCalibration;
}

/** Thẻ xu hướng; `trend = null` là khung xương. Chữ `Ước tính từ nhịp tim` đứng bên phải tiêu đề. */
function TrendCard({ spec, trend, error, today, calibration }: TrendCardViewProps) {
  return (
    <TrendChart
      metric={spec.metric}
      title={spec.title}
      aside={spec.estimated ? "Ước tính từ nhịp tim" : undefined}
      trend={trend}
      error={error}
      today={today}
      calibration={calibration}
      headingLevel={3}
      readoutDefault="end"
    />
  );
}

export interface StressTrendsProps {
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  /** Ngày đang xem; là ngày cuối của mọi cửa sổ xu hướng. */
  date: string;
  today: string;
  scenario: MockScenario;
  /** Nền cá nhân của màn: chip `Đang học cơ thể bạn (n/14 ngày)` ở hai thẻ Căng thẳng. */
  calibration: ScoreCalibration;
}

/** Khối 6: mục Xu hướng, một bộ chọn khoảng cho cả sáu thẻ; mỗi thẻ trong `Suspense` riêng. */
export function StressTrends({ range, bucket, date, today, scenario, calibration }: StressTrendsProps) {
  return (
    <MetricsTrendsSection range={range} bucket={bucket}>
      {TRENDS.map((spec) => (
        <Suspense
          // Khoá theo khoảng và ngày: đổi một trong hai thì thẻ nạp lại với khung xương đúng chiều cao.
          key={`${spec.metric}-${range}-${bucket ?? "auto"}-${date}`}
          fallback={<TrendCard spec={spec} trend={null} today={today} />}
        >
          <StressTrendCard spec={spec} range={range} bucket={bucket} date={date} today={today} scenario={scenario} calibration={calibration} />
        </Suspense>
      ))}
    </MetricsTrendsSection>
  );
}
