import type { MetricValue } from "@kinetiq/contracts";
import { loadBand } from "@kinetiq/scoring";
import { MetricsDetailsSection } from "@/components/metrics/frame";
import { DetailRow } from "@/components/metrics/sleep/metric-detail-groups";
import { Badge } from "@/components/ui/badge";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { viewMetric } from "@/lib/metrics/metric-display";
import { describeLoadDiff, LOAD_BAND_LABELS } from "@/lib/scores/explain";

const ACWR_TITLE = "Tỷ lệ tải 7/28 ngày";

/** Số ACWR đủ tin để hiện: chỉ khi API trả `load.acwr` có số hữu hạn không âm (đủ 28 ngày dữ liệu). */
export function hasAcwr(metrics: ReadonlyArray<MetricValue>): boolean {
  const view = viewMetric(metrics, "load.acwr");
  return view.status === "ok" && view.value !== null && view.value >= 0;
}

function AcwrRow({ metrics }: { metrics: ReadonlyArray<MetricValue> }) {
  const view = viewMetric(metrics, "load.acwr");
  if (view.status !== "ok" || view.value === null || view.value < 0) {
    // Chưa đủ 28 ngày: không bịa số từ tải 7 ngày.
    return <ListRow title={ACWR_TITLE} description="Hiện khi có đủ 28 ngày dữ liệu." />;
  }
  const band = LOAD_BAND_LABELS[loadBand(view.value)];
  const diff = describeLoadDiff((view.value - 1) * 100);
  return (
    <ListRow
      title={
        <>
          <span aria-hidden="true">{ACWR_TITLE}</span>
          <span className="sr-only">{`Tỷ lệ tải 7 trên 28 ngày ${view.spoken}, mức ${band}. ${diff.replace("%", " phần trăm")}.`}</span>
        </>
      }
      description={<span aria-hidden="true">{diff}</span>}
      value={<span aria-hidden="true">{view.text}</span>}
      trailing={
        <Badge tone="neutral" size="sm" aria-hidden="true">
          {band}
        </Badge>
      }
    />
  );
}

/**
 * Mục `Tải luyện tập` (docs/design/metrics-strain.md mục 1.4). `Tải 28 ngày` và `Tỷ lệ tải 7/28 ngày` chỉ có
 * số khi API trả (đủ 28 ngày); ba mã Garmin gói Personal không có luôn hiện `Thiết bị không hỗ trợ`.
 */
export function StrainLoad({ metrics }: { metrics: ReadonlyArray<MetricValue> }) {
  const chronic = viewMetric(metrics, "load.chronic");
  return (
    <div data-slot="load" className="min-w-0">
      <MetricsDetailsSection title="Tải luyện tập">
        <ListGroup label="Tải luyện tập">
          <li>
            <DetailRow spec={{ code: "load.acute" }} view={viewMetric(metrics, "load.acute")} />
          </li>
          {chronic.status === "ok" ? (
            <li>
              <DetailRow spec={{ code: "load.chronic" }} view={chronic} />
            </li>
          ) : null}
          <li>
            <AcwrRow metrics={metrics} />
          </li>
          {(["fitness.training_status", "load.vendor_acute", "load.vendor_ratio"] as const).map((code) => (
            <li key={code}>
              <DetailRow spec={{ code }} view={viewMetric(metrics, code)} />
            </li>
          ))}
        </ListGroup>
      </MetricsDetailsSection>
    </div>
  );
}
