import type { MetricValue } from "@kinetiq/contracts";
import { useId } from "react";
import { Card } from "@/components/ui/card";
import { formatWeekdayDayMonth } from "@/components/charts/chart-geometry";
import { compositionCells } from "./body-model";

export interface BodyCompositionProps {
  metrics: ReadonlyArray<MetricValue>;
  /** Ngày đang xem `YYYY-MM-DD`, ghi ở dòng `Lần cân …`. */
  date: string;
}

/** Thẻ `Thành phần cơ thể khác` (docs/design/metrics-body.md mục 3.3): ô không có số hiện `—`; cả bốn không có thì ẩn thẻ. */
export function BodyComposition({ metrics, date }: BodyCompositionProps) {
  const titleId = useId();
  const cells = compositionCells(metrics);
  if (!cells) return null;
  return (
    <Card data-slot="body-composition" role="group" aria-labelledby={titleId}>
      <h3 id={titleId} className="text-headline text-text">
        Thành phần cơ thể khác
      </h3>
      <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-3">
        {cells.map((cell) => (
          <div key={cell.code} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-caption text-text-muted">{cell.label}</dt>
            <dd className="m-0 font-numeric text-footnote text-text tabular-nums">{cell.text}</dd>
          </div>
        ))}
      </dl>
      <p className="text-caption text-text-subtle">{`Lần cân ${formatWeekdayDayMonth(date)}`}</p>
    </Card>
  );
}
