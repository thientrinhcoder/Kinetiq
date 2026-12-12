import { METRIC_CATALOG, type MetricCode, type MetricValue } from "@kinetiq/contracts";
import { CircleSlash } from "lucide-react";
import type { ReactNode } from "react";
import { MetricsDetailsSection } from "@/components/metrics/frame";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { baselineDeltaText, displayMetric, findMetric, NO_DATA_TEXT, UNSUPPORTED_TEXT, baselineDelta } from "@/lib/metrics/metric-values";
import { RECOVERY_DETAIL_GROUPS } from "./recovery-details-model";

function NoData() {
  return <span className="text-footnote text-text-subtle">{NO_DATA_TEXT}</span>;
}

function Unsupported() {
  return (
    <span className="inline-flex items-center gap-1 text-footnote text-text-subtle">
      <CircleSlash aria-hidden="true" className="size-4 shrink-0" />
      {UNSUPPORTED_TEXT}
    </span>
  );
}

/** Mô tả riêng của vài dòng; còn lại dùng dòng so với nền khi mã mang nền. */
const ROW_NOTES: Partial<Record<MetricCode, string>> = {
  "hrv.vendor_baseline": "Để đối chiếu với nền của Kinetiq",
};

function row(metrics: ReadonlyArray<MetricValue>, code: MetricCode): ReactNode {
  const metric = findMetric(metrics, code);
  const display = displayMetric(metric, code);
  const title = METRIC_CATALOG[code].nameVi;
  const key = code;
  if (display.status === "unsupported") {
    return (
      <li key={key}>
        <ListRow title={title} trailing={<Unsupported />} />
      </li>
    );
  }
  if (display.status === "no_data") {
    return (
      <li key={key}>
        <ListRow title={title} trailing={<NoData />} />
      </li>
    );
  }
  const note = ROW_NOTES[code] ?? baselineDeltaText(code, baselineDelta(metric)) ?? undefined;
  return (
    <li key={key}>
      <ListRow title={title} description={note} value={display.text} />
    </li>
  );
}

export interface RecoveryDetailsProps {
  metrics: ReadonlyArray<MetricValue>;
}

/**
 * Năm nhóm chi tiết (docs/design/metrics-recovery.md mục 6, metrics-sleep.md mục 1.5): dòng tĩnh, nhóm
 * trống hoàn toàn gộp một dòng `Không có dữ liệu`; dòng `Thiết bị không hỗ trợ` không bao giờ gộp hay ẩn.
 */
export function RecoveryDetails({ metrics }: RecoveryDetailsProps) {
  return (
    <>
      {RECOVERY_DETAIL_GROUPS.map((group) => {
        const states = group.codes.map((code) => displayMetric(findMetric(metrics, code), code).status);
        const allEmpty = states.every((status) => status === "no_data");
        return (
          <MetricsDetailsSection key={group.title} title={group.title}>
            {group.note ? <p className="text-footnote text-text-muted">{group.note}</p> : null}
            <ListGroup label={group.title}>
              {allEmpty ? (
                <li>
                  <ListRow title={group.title} trailing={<NoData />} />
                </li>
              ) : (
                group.codes.map((code) => row(metrics, code))
              )}
            </ListGroup>
          </MetricsDetailsSection>
        );
      })}
    </>
  );
}
