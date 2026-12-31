import type { MetricValue, TrendBucket, TrendRange } from "@kinetiq/contracts";
import { Suspense, type ReactNode } from "react";
import { CyclePhaseCard } from "@/components/metrics/cycle/cycle-phase-card";
import { MetricsScreenError, MetricsScreenSessionExpired } from "@/components/metrics/frame";
import { MetricTrendCard, MetricTrendCardPlaceholder } from "@/components/metrics/fitness/metric-trend-card";
import { RangeScopeSection } from "@/components/metrics/fitness/range-scope-section";
import { UnsupportedCard } from "@/components/metrics/fitness/unsupported-card";
import { SectionHeader } from "@/components/ui/section-header";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { viewMetric } from "@/lib/metrics/metric-display";
import { BodyComposition } from "./body-composition";
import {
  ACTIVITY_CARDS,
  bodyMeasurementsHref,
  BODY_CARDS,
  BODY_UNSUPPORTED_CODES,
  noteText,
  WATER_CARD,
  type BodyTrendCardSpec,
} from "./body-model";
import { BodyNeverWeighed } from "./body-never-weighed";
import { BodySources } from "./body-sources";

interface Common {
  date: string;
  today: string;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario: MockScenario;
}

export type BodyBodyProps = Common;

/** Một thẻ xu hướng trong `Suspense` riêng: thẻ nào về trước hiện trước, màn đầu không chờ đủ mười hai thẻ. */
function TrendCardSlot({ spec, metrics, common }: { spec: BodyTrendCardSpec; metrics: ReadonlyArray<MetricValue>; common: Common }) {
  return (
    <Suspense fallback={<MetricTrendCardPlaceholder metric={spec.metric} today={common.today} />}>
      <MetricTrendCard
        metric={spec.metric}
        readoutDefault={spec.readoutDefault}
        footnote={noteText(metrics, spec.note)}
        {...common}
      />
    </Suspense>
  );
}

function Section({ slot, title, titleId, children }: { slot: string; title: string; titleId: string; children: ReactNode }) {
  return (
    <section data-slot={slot} aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeader level={2} title={title} titleId={titleId} />
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </section>
  );
}

/** Phần dữ liệu của màn Sinh hoạt và cơ thể (khối 3 trở đi của khung); lỗi API thay cả phần này. */
export async function BodyBody({ date, today, range, bucket, scenario }: BodyBodyProps) {
  let screen;
  try {
    screen = await loadMetricsScreen("body", date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }

  const common: Common = { date, today, range, bucket, scenario };
  // Chưa từng có số cân: bốn thẻ cân nặng và thẻ thành phần gộp một khối, không gọi xu hướng `body.*`.
  const neverWeighed = viewMetric(screen.metrics, "body.weight").status === "unsupported";

  return (
    <RangeScopeSection range={range} bucket={bucket}>
      <Section slot="activity" title="Sinh hoạt" titleId="sinh-hoat-tieu-de">
        {ACTIVITY_CARDS.map((spec) => (
          <TrendCardSlot key={spec.metric} spec={spec} metrics={screen.metrics} common={common} />
        ))}
      </Section>
      <Section slot="body" title="Cơ thể" titleId="co-the-tieu-de">
        <CyclePhaseCard metrics={screen.metrics} date={date} today={today} />
        {neverWeighed ? (
          <BodyNeverWeighed href={bodyMeasurementsHref(scenario)} />
        ) : (
          <>
            {BODY_CARDS.map((spec) => (
              <TrendCardSlot key={spec.metric} spec={spec} metrics={screen.metrics} common={common} />
            ))}
            <BodyComposition metrics={screen.metrics} date={date} />
            <BodySources sources={screen.bodySources} href={bodyMeasurementsHref(scenario)} />
          </>
        )}
      </Section>
      <Section slot="water" title="Nước" titleId="nuoc-tieu-de">
        <TrendCardSlot spec={WATER_CARD} metrics={screen.metrics} common={common} />
      </Section>
      <UnsupportedCard codes={BODY_UNSUPPORTED_CODES} />
    </RangeScopeSection>
  );
}
