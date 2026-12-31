import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { Suspense } from "react";
import { MetricsScreenError, MetricsScreenSessionExpired } from "@/components/metrics/frame";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { viewMetric } from "@/lib/metrics/metric-display";
import { FitnessAgeComponents } from "./fitness-age";
import { FITNESS_UNSUPPORTED_CODES } from "./fitness-model";
import { FitnessZones } from "./fitness-zones";
import { MetricTrendCard, MetricTrendCardPlaceholder } from "./metric-trend-card";
import { NeverHadBlock } from "./never-had-block";
import { RangeScopeSection } from "./range-scope-section";
import { UnsupportedCard } from "./unsupported-card";

const VO2_NOTE = "Garmin tính VO2 max từ buổi chạy hoặc đạp xe ngoài trời có GPS và nhịp tim.";
const VO2_NEVER =
  "Tài khoản Garmin của bạn chưa từng có VO2 max. Garmin tính chỉ số này từ buổi chạy hoặc đạp xe ngoài trời có GPS và nhịp tim.";
const AGE_NEVER =
  "Tài khoản Garmin của bạn chưa từng có tuổi thể lực. Garmin tính chỉ số này từ BMI, nhịp tim nghỉ và vận động mạnh.";

export interface FitnessBodyProps {
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario: MockScenario;
}

/** Phần dữ liệu của màn Thể lực (khối 3 trở đi của khung); lỗi API thay cả phần này, khung đầu vẫn hiện. */
export async function FitnessBody({ date, today, range, bucket, scenario }: FitnessBodyProps) {
  let screen;
  try {
    screen = await loadMetricsScreen("fitness", date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }

  // Mã Garmin chưa từng có giá trị (tài khoản chỉ đeo Cirqa): khối `Thiết bị không hỗ trợ`, không gọi xu hướng.
  const vo2Never = viewMetric(screen.metrics, "fitness.vo2max").status === "unsupported";
  const ageNever = viewMetric(screen.metrics, "fitness.vendor_age").status === "unsupported";
  const trendProps = { date, today, range, bucket, scenario, headingLevel: 2, readoutDefault: "latest" } as const;

  return (
    <RangeScopeSection range={range} bucket={bucket}>
      <section data-slot="vo2max" className="flex min-w-0 flex-col">
        {vo2Never ? (
          <NeverHadBlock metric="fitness.vo2max" description={VO2_NEVER} headingLevel={2} />
        ) : (
          <Suspense fallback={<MetricTrendCardPlaceholder metric="fitness.vo2max" today={today} headingLevel={2} />}>
            <MetricTrendCard metric="fitness.vo2max" footnote={VO2_NOTE} {...trendProps} />
          </Suspense>
        )}
      </section>
      <section data-slot="fitness-age" className="flex min-w-0 flex-col gap-3">
        {ageNever ? (
          <NeverHadBlock metric="fitness.vendor_age" description={AGE_NEVER} headingLevel={2} />
        ) : (
          <Suspense fallback={<MetricTrendCardPlaceholder metric="fitness.vendor_age" today={today} headingLevel={2} />}>
            <MetricTrendCard metric="fitness.vendor_age" {...trendProps} />
          </Suspense>
        )}
        {screen.fitnessAgeComponents ? <FitnessAgeComponents components={screen.fitnessAgeComponents} /> : null}
      </section>
      <FitnessZones screen={screen} />
      <UnsupportedCard codes={FITNESS_UNSUPPORTED_CODES} />
    </RangeScopeSection>
  );
}
