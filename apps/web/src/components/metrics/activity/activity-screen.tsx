import { METRIC_CATALOG, type ActivityDetail, type FitnessScreenResponse } from "@kinetiq/contracts";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/states/empty-state";
import { buttonVariants } from "@/components/ui/button-variants";
import { SectionHeader } from "@/components/ui/section-header";
import { HrZoneBars } from "@/components/charts/hr-zone-bars";
import { RouteUnsupported } from "@/components/charts/route-unsupported";
import { MetricsScreenSessionExpired } from "@/components/metrics/frame";
import { MetricDetailGroups } from "@/components/metrics/sleep/metric-detail-groups";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { formatDate, formatTime, formatWeekday } from "@/lib/format";
import { loadActivityDetail } from "@/lib/metrics/load-activity-detail";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { viewMetric } from "@/lib/metrics/metric-display";
import { screenHref } from "@/lib/metrics/screen-params";
import { activityTypeLabel } from "@/lib/scores/explain";
import { cn } from "@/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActivityBackLink } from "./activity-back-link";
import { ActivityError } from "./activity-error";
import { DISTANCE_ACTIVITY_TYPES } from "./activity-labels";
import { detailGroups } from "./activity-layout";
import { ActivityBestSplits, ActivityPlan, ActivitySplits, ActivityStrength } from "./activity-lists";
import { ActivitySummary } from "./activity-summary";

const HEADING_ID = "tieu-de-hoat-dong";
const STRAIN_PATH = "/chi-so/strain";

export interface ActivityScreenProps {
  activityId: string;
  today: string;
  scenario?: MockScenario;
}

function ActivityShell({ backHref, label, children }: { backHref: string; label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="flex min-w-0 flex-col gap-3">
      <ActivityBackLink href={backHref} />
      {children}
    </section>
  );
}

/** `Chạy bộ · Thứ Ba, 01/12 · 06:12`: ngày lịch của giờ bắt đầu, không phải ngày sinh lý. */
function activityMeta(detail: ActivityDetail): string {
  const start = new Date(detail.startAt);
  return [activityTypeLabel(detail.type), `${formatWeekday(start)}, ${formatDate(start).slice(0, 5)}`, formatTime(start)].join(" · ");
}

function spokenMeta(detail: ActivityDetail): string {
  const start = new Date(detail.startAt);
  return `${activityTypeLabel(detail.type)}, ${formatWeekday(start)} ${formatDate(start).slice(0, 5)}, bắt đầu ${formatTime(start)}.`;
}

/**
 * Màn chi tiết một buổi tập (docs/design/metrics-strain.md mục 2). Tên buổi tập hiện nguyên văn như Garmin.
 * Không có bản đồ: ô `Chưa hỗ trợ bản đồ` luôn có, không request nào mang toạ độ (hợp đồng không có trường toạ độ).
 */
export async function ActivityScreen({ activityId, today, scenario }: ActivityScreenProps) {
  let detail: ActivityDetail;
  try {
    detail = await loadActivityDetail(activityId, scenario);
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    const backHref = STRAIN_PATH;
    if (error.status === 404) {
      return (
        <ActivityShell backHref={backHref} label="Chi tiết buổi tập">
          <EmptyState
            layout="section"
            headingLevel={1}
            title="Không tìm thấy buổi tập"
            description="Buổi tập này không có hoặc không thuộc tài khoản của bạn."
            action={
              <Link href={backHref} className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}>
                Về Strain
              </Link>
            }
          />
        </ActivityShell>
      );
    }
    return (
      <ActivityShell backHref={backHref} label="Chi tiết buổi tập">
        <ActivityError message={error.userMessage} />
      </ActivityShell>
    );
  }

  // Mốc dưới năm vùng nhịp tim nằm ở màn Thể lực; thiếu thì dòng phụ chỉ ghi tên vùng.
  let fitness: FitnessScreenResponse | null = null;
  try {
    fitness = await loadMetricsScreen("fitness", detail.date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
  }

  const title = detail.name ?? activityTypeLabel(detail.type);
  const hasDistance = DISTANCE_ACTIVITY_TYPES.has(detail.type);
  const powerUnsupported = viewMetric(detail.metrics, "workout.power_avg").status === "unsupported";

  return (
    <section aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-3">
      <ActivityBackLink href={screenHref(STRAIN_PATH, { date: detail.date, today })} />
      <div data-slot="title" className="flex min-w-0 flex-col gap-1">
        <h1 id={HEADING_ID} className="min-w-0 text-title-2 [overflow-wrap:anywhere]">
          {title}
        </h1>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p aria-hidden="true" className="text-footnote text-text-muted">
            {activityMeta(detail)}
          </p>
          <p className="sr-only">{spokenMeta(detail)}</p>
          {detail.isPr ? (
            <Badge tone="strain" size="sm">
              Kỷ lục cá nhân
            </Badge>
          ) : null}
        </div>
      </div>
      <ActivitySummary detail={detail} />
      <div data-slot="zones" className="min-w-0">
        <HrZoneBars zones={detail.hrZones} floors={fitness?.hrZoneFloors ?? null} />
      </div>
      <section data-slot="route" aria-labelledby="duong-chay-tieu-de" className="flex min-w-0 flex-col gap-2">
        <SectionHeader level={2} title={METRIC_CATALOG["workout.route"].nameVi} titleId="duong-chay-tieu-de" />
        <RouteUnsupported />
      </section>
      {hasDistance ? (
        <div data-slot="power-zones" className="min-w-0">
          <HrZoneBars kind="power" zones={detail.powerZones} unsupported={powerUnsupported && detail.powerZones === null} />
        </div>
      ) : null}
      <ActivitySplits splits={detail.splitSummaries} />
      <ActivityBestSplits detail={detail} />
      <ActivityStrength sets={detail.strengthSets} />
      <ActivityPlan detail={detail} />
      <div data-slot="details" className="flex min-w-0 flex-col gap-3">
        <MetricDetailGroups groups={detailGroups(detail.type)} metrics={detail.metrics} />
      </div>
    </section>
  );
}
