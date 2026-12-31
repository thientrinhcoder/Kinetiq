import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { Suspense } from "react";
import {
  MetricsScreenError,
  MetricsScreenSessionExpired,
  MetricsTrendsSection,
} from "@/components/metrics/frame";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { screenHref } from "@/lib/metrics/screen-params";
import { RecoveryAbnormalHr } from "./recovery-abnormal-hr";
import { RecoveryAlertHistory } from "./recovery-alert-history";
import { RecoveryAlerts } from "./recovery-alerts";
import { RecoveryDetails } from "./recovery-details";
import { RecoveryNight } from "./recovery-night";
import { RecoverySummary } from "./recovery-summary";
import { RecoveryTrends, RecoveryTrendsPlaceholder } from "./recovery-trends";

const RELATED_HEADING_ID = "lien-quan-tieu-de";

export interface RecoveryBodyProps {
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario: MockScenario;
  /** Phút hiện tại giờ Việt Nam khi `date` là hôm nay. */
  nowMinute?: number;
}

/** Phần dữ liệu của màn Hồi phục (khối 3 trở đi); lỗi API thay cả phần này, khung đầu vẫn hiện. */
export async function RecoveryBody({ date, today, range, bucket, scenario, nowMinute }: RecoveryBodyProps) {
  let screen;
  try {
    screen = await loadMetricsScreen("recovery", date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }

  return (
    <>
      <RecoveryAlerts alerts={screen.alerts} date={date} today={today} />
      <RecoverySummary screen={screen} />
      <MetricsTrendsSection range={range} bucket={bucket}>
        <Suspense fallback={<RecoveryTrendsPlaceholder today={today} />}>
          <RecoveryTrends date={date} today={today} range={range} bucket={bucket} calibration={screen.calibration} scenario={scenario} />
        </Suspense>
      </MetricsTrendsSection>
      <RecoveryNight screen={screen} date={date} today={today} nowMinute={nowMinute} />
      <RecoveryAbnormalHr abnormalHr={screen.abnormalHr} />
      <RecoveryAlertHistory history={screen.alertHistory} />
      <RecoveryDetails metrics={screen.metrics} />
      <section data-slot="related" aria-labelledby={RELATED_HEADING_ID} className="flex min-w-0 flex-col gap-2">
        <SectionHeader level={2} title="Liên quan" titleId={RELATED_HEADING_ID} />
        <ListGroup>
          <li>
            <ListRow
              href={screenHref("/chi-so/stress", { date, today, range, bucket })}
              title="Năng lượng và Body Battery"
              description="Xem Năng lượng tự tính và Body Battery (Garmin) trong ngày."
            />
          </li>
        </ListGroup>
      </section>
    </>
  );
}
