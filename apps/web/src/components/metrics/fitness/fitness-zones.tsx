import type { FitnessScreenResponse, MetricCode } from "@kinetiq/contracts";
import { useId } from "react";
import { Card } from "@/components/ui/card";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { displayMetric, findMetric } from "@/lib/metrics/metric-values";
import { zoneRows } from "./fitness-model";

const SETTINGS: ReadonlyArray<{ code: MetricCode; label: string }> = [
  { code: "zones.hr_max", label: "Nhịp tim tối đa" },
  { code: "zones.hr_rest", label: "Nhịp tim nghỉ" },
  { code: "zones.lthr", label: "Ngưỡng lactate" },
];

export interface FitnessZonesProps {
  screen: FitnessScreenResponse;
}

/**
 * Vùng nhịp tim (docs/design/metrics-fitness.md mục 4): cấu hình của đồng hồ, không phải thời gian trong
 * vùng, nên hàng không bấm được và không vẽ thanh. Mốc nào Garmin không trả thì bỏ dòng đó.
 */
export function FitnessZones({ screen }: FitnessZonesProps) {
  const titleId = useId();
  const method = displayMetric(findMetric(screen.metrics, "zones.method"), "zones.method");
  const settings = SETTINGS.flatMap(({ code, label }) => {
    const shown = displayMetric(findMetric(screen.metrics, code), code);
    return shown.status === "ok" ? [{ code, label, text: shown.text }] : [];
  });
  const rows = zoneRows(screen.hrZoneFloors);

  return (
    <Card data-slot="hr-zones" role="group" aria-labelledby={titleId}>
      <div className="flex min-w-0 flex-col gap-1">
        <h2 id={titleId} className="text-headline text-text">
          Vùng nhịp tim
        </h2>
        {method.status === "ok" ? <p className="text-caption text-text-muted">{method.text}</p> : null}
      </div>
      {settings.length > 0 ? (
        <dl className="m-0 flex min-w-0 flex-col">
          {settings.map((setting) => (
            <div key={setting.code} className="flex min-h-6 items-baseline justify-between gap-3">
              <dt className="text-footnote text-text-muted">{setting.label}</dt>
              <dd className="m-0 font-numeric text-footnote text-text tabular-nums">{setting.text}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {rows ? (
        <ListGroup className="bg-surface-raised" label="Năm vùng nhịp tim">
          {rows.map((row) => (
            <li key={row.zone}>
              <ListRow
                title={<span aria-hidden="true">{row.title}</span>}
                value={<span aria-hidden="true" className="text-footnote">{row.range}</span>}
              />
              <span className="sr-only">{row.spoken}</span>
            </li>
          ))}
        </ListGroup>
      ) : (
        <div className="flex min-w-0 flex-col items-center gap-1 rounded-sm bg-surface-raised px-4 py-6 text-center">
          <p className="text-footnote font-semibold text-text">Chưa có vùng nhịp tim</p>
          <p className="max-w-72 text-caption text-text-subtle">Đồng bộ Garmin để lấy vùng nhịp tim từ cài đặt đồng hồ.</p>
        </div>
      )}
      <p className="text-caption text-text-subtle">
        Garmin đặt vùng theo cài đặt trên đồng hồ. Kinetiq dùng các mốc này để tính thời gian theo vùng của buổi tập.
      </p>
    </Card>
  );
}
