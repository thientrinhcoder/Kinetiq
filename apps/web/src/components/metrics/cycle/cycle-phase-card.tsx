import type { MetricValue } from "@kinetiq/contracts";
import { Card } from "@/components/ui/card";
import { cyclePhaseView } from "./cycle-model";

export interface CyclePhaseCardProps {
  metrics: ReadonlyArray<MetricValue>;
  date: string;
  today: string;
}

/** Giai đoạn chu kỳ của ngày đang xem; không có dữ liệu chu kỳ thì không dựng gì (không khối trống). */
export function CyclePhaseCard({ metrics, date, today }: CyclePhaseCardProps) {
  const view = cyclePhaseView(metrics, date, today);
  if (!view) return null;
  return (
    <Card data-slot="cycle-phase" className="gap-1">
      <h3 aria-hidden="true" className="text-footnote font-semibold text-text-muted">
        {view.heading}
      </h3>
      <p aria-hidden="true" className="text-headline text-text">
        {view.label}
      </p>
      <p aria-hidden="true" className="text-caption text-text-subtle">
        Giai đoạn chu kỳ hiện thành dải dưới các biểu đồ xu hướng.
      </p>
      <p className="sr-only">{view.spoken}</p>
    </Card>
  );
}
