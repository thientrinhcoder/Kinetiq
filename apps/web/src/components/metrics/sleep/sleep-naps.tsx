import type { SleepScreenResponse } from "@kinetiq/contracts";
import { Card, CardTitle } from "@/components/ui/card";
import { EMPTY_VALUE, formatDuration, formatTime } from "@/lib/format";
import { viewMetric, UNSUPPORTED_TEXT } from "@/lib/metrics/metric-display";
import { spokenDuration } from "@/components/charts/chart-a11y";

/**
 * Khối `Ngủ trưa` (docs/design/metrics-sleep.md mục 2.3): tổng và từng giấc theo giờ bắt đầu. Ngày không có
 * giấc trưa hiện `—` và một câu, không hiện `0p`.
 */
export function SleepNaps({ screen }: { screen: SleepScreenResponse }) {
  const total = viewMetric(screen.metrics, "nap.total");
  const naps = [...screen.naps].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const empty = naps.length === 0;
  const spokenTotal = total.status === "ok" ? `tổng ${spokenDuration(total.value ?? 0)}` : "";
  return (
    <Card data-slot="naps" role="region" aria-labelledby="tieu-de-ngu-trua">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <CardTitle id="tieu-de-ngu-trua">Ngủ trưa</CardTitle>
        {total.status === "unsupported" ? (
          <span className="text-footnote text-text-subtle">{UNSUPPORTED_TEXT}</span>
        ) : (
          <span aria-hidden="true" className="font-numeric text-headline tabular-nums text-text">
            {total.status === "ok" && !empty ? total.text : EMPTY_VALUE}
          </span>
        )}
      </div>
      {empty ? (
        <p className="text-footnote text-text-muted">Không có giấc ngủ trưa trong ngày này.</p>
      ) : (
        <>
          {spokenTotal ? <p className="sr-only">{spokenTotal}</p> : null}
          <ul className="flex min-w-0 flex-col">
            {naps.map((nap) => (
              <li key={nap.startAt} className="flex min-h-6 items-center text-footnote text-text">
                <span aria-hidden="true">{`${formatTime(new Date(nap.startAt))}–${formatTime(new Date(nap.endAt))} · ${formatDuration(nap.durationMin)}`}</span>
                <span className="sr-only">{`Từ ${formatTime(new Date(nap.startAt))} tới ${formatTime(new Date(nap.endAt))}, ${spokenDuration(nap.durationMin)}.`}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
