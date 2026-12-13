import type { MetricCode, TrendRange } from "@kinetiq/contracts";
import type { ReactNode } from "react";
import { MetricCell } from "@/components/metrics/sleep/metric-summary";
import { SleepSummary } from "@/components/metrics/sleep/sleep-summary";
import { RecoverySummary } from "@/components/metrics/recovery/recovery-summary";
import { StrainSummary } from "@/components/metrics/strain/strain-summary";
import { Card } from "@/components/ui/card";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { formatTime } from "@/lib/format";
import { energyBandLabel, stressBandLabel } from "@/lib/metrics/labels";
import { loadMetricsScreen, loadMetricTrends } from "@/lib/metrics/load-metrics";
import { viewMetric } from "@/lib/metrics/metric-display";
import { latestReading, readingDateNote, viewNumber } from "./overview-model";

/*
 * Thẻ tóm tắt của từng màn trên trang mục lục Chỉ số: số của ngày đang xem (mặc định hôm nay), chỉ số thưa
 * (cân nặng, VO2 max) lấy lần đo gần nhất trong 90 ngày. Mỗi thẻ tự nạp và tự báo lỗi, không làm hỏng thẻ khác.
 */

export interface OverviewSummaryProps {
  date: string;
  scenario: MockScenario;
}

/** Khoảng tìm lần đo gần nhất của chỉ số thưa. */
const LATEST_WINDOW: TrendRange = 90;

function SummaryError({ error }: { error: unknown }) {
  if (!isApiClientError(error)) throw error;
  return (
    <Card data-slot="summary-error">
      <p className="text-footnote text-text-muted">{error.userMessage}</p>
    </Card>
  );
}

function UpdatedAt({ value }: { value: string | null }) {
  return (
    <p className="text-caption text-text-subtle">{value === null ? "Chưa đồng bộ" : `Cập nhật lúc ${formatTime(new Date(value))}`}</p>
  );
}

/** Thẻ lưới hai cột không có vòng điểm, cùng kiểu ô số với thẻ tóm tắt của màn chi tiết. */
function PlainSummaryCard({ srTitle, id, updatedAt, children }: { srTitle: string; id: string; updatedAt?: string | null; children: ReactNode }) {
  return (
    <Card data-slot="summary" role="region" aria-labelledby={id} className="gap-3">
      <h3 id={id} className="sr-only">
        {srTitle}
      </h3>
      {updatedAt === undefined ? null : <UpdatedAt value={updatedAt} />}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-3">{children}</dl>
    </Card>
  );
}

export async function SleepOverview({ date, scenario }: OverviewSummaryProps) {
  const [result] = await Promise.allSettled([loadMetricsScreen("sleep", date, { scenario })]);
  return result.status === "fulfilled" ? <SleepSummary screen={result.value} /> : <SummaryError error={result.reason} />;
}

export async function StrainOverview({ date, scenario }: OverviewSummaryProps) {
  const [result] = await Promise.allSettled([loadMetricsScreen("strain", date, { scenario })]);
  return result.status === "fulfilled" ? <StrainSummary screen={result.value} /> : <SummaryError error={result.reason} />;
}

export async function RecoveryOverview({ date, scenario }: OverviewSummaryProps) {
  const [result] = await Promise.allSettled([loadMetricsScreen("recovery", date, { scenario })]);
  return result.status === "fulfilled" ? <RecoverySummary screen={result.value} /> : <SummaryError error={result.reason} />;
}

export async function StressOverview({ date, scenario }: OverviewSummaryProps) {
  const [result] = await Promise.allSettled([loadMetricsScreen("stress", date, { scenario })]);
  if (result.status === "rejected") return <SummaryError error={result.reason} />;
  const screen = result.value;
  const { stressDay, energyDay, metrics } = screen;
  return (
    <PlainSummaryCard id="tom-tat-stress" srTitle="Tóm tắt Căng thẳng và Năng lượng" updatedAt={screen.updatedAt}>
      <MetricCell
        label="Căng thẳng"
        view={viewMetric(metrics, "stress.self_avg")}
        sub={stressDay?.band ? stressBandLabel(stressDay.band) : undefined}
      />
      <MetricCell label="Căng thẳng cao nhất" view={viewMetric(metrics, "stress.self_max")} />
      <MetricCell
        label="Năng lượng hiện tại"
        view={viewNumber("energy.self_min", energyDay?.current)}
        sub={energyDay?.band ? energyBandLabel(energyDay.band) : undefined}
      />
      <MetricCell label="Body Battery (Garmin)" view={viewMetric(metrics, "energy.vendor_latest")} />
    </PlainSummaryCard>
  );
}

/** Lần đo gần nhất của các chỉ số thưa, gọi song song; chỉ số lỗi thành `no_data`. */
async function loadLatest(codes: ReadonlyArray<MetricCode>, date: string, scenario: MockScenario) {
  const results = await loadMetricTrends({ metrics: codes, range: LATEST_WINDOW, end: date }, { scenario });
  return results.map((result) => latestReading(result.metric, result.ok ? result.trend : null));
}

export async function FitnessOverview({ date, scenario }: OverviewSummaryProps) {
  const [vo2, age] = await loadLatest(["fitness.vo2max", "fitness.vendor_age"], date, scenario);
  if (!vo2 || !age) return null;
  return (
    <PlainSummaryCard id="tom-tat-the-luc" srTitle="Tóm tắt Thể lực, lần đo gần nhất">
      <MetricCell label="VO2 max" view={vo2.view} sub={readingDateNote(vo2, date)} />
      <MetricCell label="Tuổi thể lực" view={age.view} sub={readingDateNote(age, date)} />
    </PlainSummaryCard>
  );
}

export async function BodyOverview({ date, scenario }: OverviewSummaryProps) {
  const [screenResult, latest] = await Promise.allSettled([
    loadMetricsScreen("body", date, { scenario }),
    loadLatest(["body.weight", "body.fat_pct"], date, scenario),
  ]);
  if (screenResult.status === "rejected") return <SummaryError error={screenResult.reason} />;
  const screen = screenResult.value;
  const [weight, fat] = latest.status === "fulfilled" ? latest.value : [];
  return (
    <PlainSummaryCard id="tom-tat-sinh-hoat" srTitle="Tóm tắt Sinh hoạt và cơ thể" updatedAt={screen.updatedAt}>
      <MetricCell label="Bước chân" view={viewMetric(screen.metrics, "activity_day.steps")} />
      <MetricCell label="Tổng calo" view={viewMetric(screen.metrics, "activity_day.kcal_total")} />
      <MetricCell
        label="Cân nặng"
        view={weight?.view ?? { status: "no_data", code: "body.weight" }}
        sub={weight ? readingDateNote(weight, date) : undefined}
      />
      <MetricCell
        label="Tỷ lệ mỡ"
        view={fat?.view ?? { status: "no_data", code: "body.fat_pct" }}
        sub={fat ? readingDateNote(fat, date) : undefined}
      />
    </PlainSummaryCard>
  );
}
