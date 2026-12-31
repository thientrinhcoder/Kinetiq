import type { FitnessScreenResponse, SleepScreenResponse, StrainScreenResponse, TrendBucket, TrendRange } from "@kinetiq/contracts";
import { Suspense } from "react";
import { HrZoneBars } from "@/components/charts/hr-zone-bars";
import { MetricsScreenError, MetricsScreenSessionExpired, MetricsTrendsSection } from "@/components/metrics/frame";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { sleepMinuteRange } from "@/lib/metrics/day-ranges";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { StrainActivities } from "./strain-activities";
import { StrainHeartRate } from "./strain-heart-rate";
import { hasAcwr, StrainLoad } from "./strain-load";
import { StrainSummary } from "./strain-summary";
import { StrainTrendCards, StrainTrendCardsFallback } from "./strain-trends";

export interface StrainScreenProps {
  date: string;
  today: string;
  nowMinute: number;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario?: MockScenario;
}

/** Màn phụ trợ (mốc vùng nhịp tim, giấc ngủ chính): lỗi hay thiếu thì bỏ phần phụ, không làm hỏng màn Strain. */
function optional<T>(result: PromiseSettledResult<T>): T | null {
  return result.status === "fulfilled" ? result.value : null;
}

/**
 * Phần dữ liệu của màn Strain (docs/design/metrics-strain.md mục 1): tóm tắt, hoạt động, vùng nhịp tim, nhịp
 * tim trong ngày, tải, xu hướng. Mốc vùng nhịp tim lấy từ màn Thể lực, giấc ngủ chính từ màn Giấc ngủ, cùng gọi song song.
 */
export async function StrainScreen({ date, today, nowMinute, range, bucket, scenario }: StrainScreenProps) {
  const [strainResult, fitnessResult, sleepResult] = await Promise.allSettled([
    loadMetricsScreen("strain", date, { scenario }),
    loadMetricsScreen("fitness", date, { scenario }),
    loadMetricsScreen("sleep", date, { scenario }),
  ]);
  if (strainResult.status === "rejected") {
    const error: unknown = strainResult.reason;
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }
  const screen: StrainScreenResponse = strainResult.value;
  const fitness: FitnessScreenResponse | null = optional(fitnessResult);
  const sleepScreen: SleepScreenResponse | null = optional(sleepResult);
  const withAcwr = hasAcwr(screen.metrics);

  return (
    <>
      <StrainSummary screen={screen} />
      <StrainActivities screen={screen} isToday={date === today} />
      <div data-slot="zones" className="min-w-0">
        <HrZoneBars zones={screen.hrZones} floors={fitness?.hrZoneFloors ?? null} />
      </div>
      <StrainHeartRate screen={screen} today={today} nowMinute={nowMinute} sleep={sleepScreen ? sleepMinuteRange(sleepScreen.metrics) : null} />
      <StrainLoad metrics={screen.metrics} />
      <MetricsTrendsSection range={range} bucket={bucket}>
        <Suspense fallback={<StrainTrendCardsFallback today={today} calibration={screen.calibration} withAcwr={withAcwr} />}>
          <StrainTrendCards date={date} today={today} range={range} bucket={bucket} calibration={screen.calibration} withAcwr={withAcwr} scenario={scenario} />
        </Suspense>
      </MetricsTrendsSection>
    </>
  );
}
