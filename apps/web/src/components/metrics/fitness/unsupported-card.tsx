import { METRIC_CATALOG, type MetricCode } from "@kinetiq/contracts";
import { CircleSlash } from "lucide-react";
import { useId } from "react";
import { Card } from "@/components/ui/card";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { UNSUPPORTED_TEXT } from "@/lib/metrics/metric-display";

export interface UnsupportedCardProps {
  /** Mã `unsupported` của danh mục, theo thứ tự danh mục. */
  codes: readonly MetricCode[];
  title?: string;
  /** Mã khối, ví dụ `unsupported`. */
  slot?: string;
}

/**
 * Khối `Không có trong gói Garmin Personal`: mỗi mã đúng một dòng tĩnh `Thiết bị không hỗ trợ`, luôn hiện như
 * nhau ở mọi tài khoản và mọi ngày (docs/design/metrics-fitness.md mục 5), nên không gộp, không ẩn.
 */
export function UnsupportedCard({ codes, title = "Không có trong gói Garmin Personal", slot = "unsupported" }: UnsupportedCardProps) {
  const titleId = useId();
  return (
    <Card data-slot={slot} role="group" aria-labelledby={titleId}>
      <h2 id={titleId} className="text-headline text-text">
        {title}
      </h2>
      <ListGroup className="bg-surface-raised" label={title}>
        {codes.map((code) => (
          <li key={code}>
            <ListRow
              icon={<CircleSlash />}
              title={METRIC_CATALOG[code].nameVi}
              trailing={<span className="text-footnote text-text-subtle">{UNSUPPORTED_TEXT}</span>}
            />
          </li>
        ))}
      </ListGroup>
      <p className="text-caption text-text-subtle">Gói Garmin Personal không trả các chỉ số này.</p>
    </Card>
  );
}
