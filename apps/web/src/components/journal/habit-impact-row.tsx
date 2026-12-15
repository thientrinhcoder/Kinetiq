import { HABIT_METRICS, type HabitImpact } from "@kinetiq/contracts";
import { CalendarClock, CircleCheck, CircleMinus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  HABIT_METRIC_LABELS,
  HABIT_STATUS_LABELS,
  UNCLEAR_DESCRIPTION,
  habitCardStatus,
  habitCountsLabel,
  habitMetricView,
  habitProgress,
} from "./habit-impact-logic";

const STATUS_ICONS = { clear: CircleCheck, unclear: CircleMinus, insufficient: CalendarClock } satisfies Record<
  ReturnType<typeof habitCardStatus>,
  LucideIcon
>;

/** Thẻ một thói quen: số lần Có/Không, trạng thái bằng chữ, rồi chi tiết theo trạng thái. Thẻ không bấm được. */
export function HabitImpactRow({ item }: { item: HabitImpact }) {
  const status = habitCardStatus(item);
  const titleId = `thoi-quen-${item.itemId}`;
  const StatusIcon = STATUS_ICONS[status];
  return (
    <section
      aria-labelledby={titleId}
      data-status={status}
      className="flex min-w-0 flex-col gap-2.5 rounded-lg bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id={titleId} className="min-w-0 text-headline break-words">
          {item.name}
        </h2>
        <p className="shrink-0 pt-0.5 text-footnote whitespace-nowrap text-text-muted tabular-nums">
          {habitCountsLabel(item.withCount, item.withoutCount)}
        </p>
      </div>
      <Badge tone="neutral" size="sm" className="self-start" icon={<StatusIcon strokeWidth={2.25} />}>
        {HABIT_STATUS_LABELS[status]}
      </Badge>

      {status === "clear" ? (
        <>
          {item.sentence ? <p className="text-body">{item.sentence}</p> : null}
          <dl className="border-t border-border">
            {HABIT_METRICS.map((metric) => {
              const view = habitMetricView(item.metrics[metric]);
              const Arrow = view.status === "clear" ? (view.direction === "up" ? TrendingUp : TrendingDown) : null;
              return (
                <div
                  key={metric}
                  className="grid grid-cols-[76px_1fr] gap-x-3 border-b border-border py-2.5 last:border-0"
                >
                  <dt className="pt-0.5 text-footnote text-text-muted">{HABIT_METRIC_LABELS[metric]}</dt>
                  {view.status === "clear" && Arrow ? (
                    <dd className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 text-body font-semibold">
                        <Arrow aria-hidden="true" className="size-4 shrink-0" />
                        {view.headline}
                      </span>
                      <span className="text-footnote text-text-subtle">{view.detail}</span>
                    </dd>
                  ) : (
                    <dd className="min-w-0 text-body text-text-muted">{view.headline}</dd>
                  )}
                </div>
              );
            })}
          </dl>
        </>
      ) : status === "unclear" ? (
        <p className="text-footnote text-text-muted">{UNCLEAR_DESCRIPTION}</p>
      ) : (
        <InsufficientProgress item={item} />
      )}
    </section>
  );
}

function InsufficientProgress({ item }: { item: HabitImpact }) {
  const progress = habitProgress(item);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 text-footnote text-text-muted">{progress.label}</p>
        <p className="shrink-0 text-footnote font-semibold whitespace-nowrap tabular-nums">{progress.valueText}</p>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={progress.max}
        aria-valuenow={progress.value}
        aria-label={progress.ariaLabel}
        className="h-1.5 overflow-hidden rounded-full bg-ring-track"
      >
        <div
          className="h-full rounded-full bg-text-subtle"
          style={{ width: `${(progress.value / progress.max) * 100}%` }}
        />
      </div>
    </div>
  );
}
