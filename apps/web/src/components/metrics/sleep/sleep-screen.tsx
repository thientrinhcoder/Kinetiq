import { Suspense } from "react";
import { StageBars } from "@/components/charts/stage-bars";
import { MetricsScreenError, MetricsScreenSessionExpired, MetricsTrendsSection } from "@/components/metrics/frame";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { MetricDetailGroups } from "./metric-detail-groups";
import { SleepNaps } from "./sleep-naps";
import { SLEEP_DETAIL_GROUPS } from "./sleep-details";
import { SleepSummary } from "./sleep-summary";
import { SleepTonight } from "./sleep-tonight";
import { SleepTrendCards, SleepTrendCardsFallback } from "./sleep-trends";

export interface SleepScreenProps {
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario?: MockScenario;
}

/**
 * Phần dữ liệu của màn Giấc ngủ (docs/design/metrics-sleep.md mục 2): tóm tắt, cột giai đoạn, tối nay, ngủ
 * trưa, xu hướng, chi tiết. API lỗi thì khối đầu của khung vẫn hiện và thay phần này bằng thẻ lỗi.
 */
export async function SleepScreen({ date, today, range, bucket, scenario }: SleepScreenProps) {
  let screen;
  try {
    screen = await loadMetricsScreen("sleep", date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }

  return (
    <>
      <SleepSummary screen={screen} />
      <div data-slot="stages">
        <StageBars date={date} metrics={screen.metrics} />
      </div>
      <SleepTonight screen={screen} today={today} />
      <SleepNaps screen={screen} />
      <MetricsTrendsSection range={range} bucket={bucket}>
        <Suspense fallback={<SleepTrendCardsFallback today={today} calibration={screen.calibration} />}>
          <SleepTrendCards date={date} today={today} range={range} bucket={bucket} calibration={screen.calibration} scenario={scenario} />
        </Suspense>
      </MetricsTrendsSection>
      <MetricDetailGroups groups={SLEEP_DETAIL_GROUPS} metrics={screen.metrics} />
    </>
  );
}
