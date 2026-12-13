import { METRIC_CATALOG, type MetricCode, type MetricValue } from "@kinetiq/contracts";
import { CircleSlash } from "lucide-react";
import { MetricsDetailsSection } from "@/components/metrics/frame";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { baselineNote, NO_DATA_TEXT, UNSUPPORTED_TEXT, viewMetric, type MetricView } from "@/lib/metrics/metric-display";

/*
 * Danh sách chi tiết tĩnh của màn Chỉ số (docs/design/metrics-sleep.md mục 1.5): mỗi nhóm là một
 * `MetricsDetailsSection` + `ListGroup`. Dòng `ok` có số bên phải, dòng `no_data` ghi `Không có dữ liệu`,
 * dòng `unsupported` ghi `Thiết bị không hỗ trợ` kèm biểu tượng. Nhóm mà mọi mã đều `no_data` thu thành một
 * dòng; dòng `unsupported` không bao giờ gộp hay ẩn.
 */

export interface DetailRowSpec {
  code: MetricCode;
  /** Tên hiển thị thay `nameVi` của danh mục. */
  title?: string;
  /** Mô tả cố định dưới tên (`Thang 1–10`), chỉ hiện khi dòng có số. */
  hint?: string;
}

export interface DetailGroupSpec {
  title: string;
  /** Câu dưới tên nhóm (`Gói Garmin Personal không trả các chỉ số này.`). */
  description?: string;
  rows: ReadonlyArray<DetailRowSpec>;
  /** Câu trong dòng gộp khi mọi mã `no_data`; mặc định `Không có dữ liệu`. */
  emptyText?: string;
}

function UnsupportedTrailing() {
  return (
    <span className="inline-flex items-center gap-1 text-footnote text-text-subtle">
      <CircleSlash aria-hidden="true" className="size-4" />
      {UNSUPPORTED_TEXT}
    </span>
  );
}

export function DetailRow({ spec, view }: { spec: DetailRowSpec; view: MetricView }) {
  const name = spec.title ?? METRIC_CATALOG[spec.code].nameVi;
  if (view.status === "unsupported") {
    return <ListRow title={name} trailing={<UnsupportedTrailing />} />;
  }
  if (view.status === "no_data") {
    return <ListRow title={name} trailing={<span className="text-footnote text-text-subtle">{NO_DATA_TEXT}</span>} />;
  }
  const note = baselineNote(view);
  const isText = METRIC_CATALOG[spec.code].format === "label" || METRIC_CATALOG[spec.code].range;
  const description = [note?.text, spec.hint].filter(Boolean).join(" · ");
  return (
    <ListRow
      title={
        <>
          <span aria-hidden="true">{name}</span>
          <span className="sr-only">{`${name}, ${view.spoken}${note ? `, ${note.spoken}` : ""}.`}</span>
        </>
      }
      description={description ? <span aria-hidden="true">{description}</span> : undefined}
      value={isText ? undefined : <span aria-hidden="true">{view.full}</span>}
      trailing={isText ? <span aria-hidden="true" className="text-body font-semibold text-text">{view.full}</span> : undefined}
    />
  );
}

export function MetricDetailGroup({ group, metrics }: { group: DetailGroupSpec; metrics: ReadonlyArray<MetricValue> }) {
  const views = group.rows.map((spec) => ({ spec, view: viewMetric(metrics, spec.code) }));
  const allEmpty = views.every(({ view }) => view.status === "no_data");
  return (
    <MetricsDetailsSection title={group.title}>
      {group.description ? <p className="text-footnote text-text-muted">{group.description}</p> : null}
      <ListGroup label={group.title}>
        {allEmpty ? (
          <li>
            <ListRow
              title={group.title}
              trailing={<span className="text-footnote text-text-subtle">{group.emptyText ?? NO_DATA_TEXT}</span>}
            />
          </li>
        ) : (
          views.map(({ spec, view }) => (
            <li key={spec.code}>
              <DetailRow spec={spec} view={view} />
            </li>
          ))
        )}
      </ListGroup>
    </MetricsDetailsSection>
  );
}

/** Các nhóm chi tiết theo đúng thứ tự `groups`. Nhóm không có dòng nào thì không dựng. */
export function MetricDetailGroups({ groups, metrics }: { groups: ReadonlyArray<DetailGroupSpec>; metrics: ReadonlyArray<MetricValue> }) {
  return (
    <>
      {groups
        .filter((group) => group.rows.length > 0)
        .map((group) => (
          <MetricDetailGroup key={group.title} group={group} metrics={metrics} />
        ))}
    </>
  );
}
