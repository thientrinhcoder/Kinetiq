import type { SleepScreenResponse } from "@kinetiq/contracts";
import { Card, CardTitle } from "@/components/ui/card";
import { formatDuration, formatTime } from "@/lib/format";
import { NO_DATA_TEXT, UNSUPPORTED_TEXT, viewMetric } from "@/lib/metrics/metric-display";
import { spokenDuration } from "@/components/charts/chart-a11y";

/**
 * Khối `Ngủ trưa` (docs/design/metrics-sleep.md mục 2.3): tổng và từng giấc theo giờ bắt đầu. `nap.total` `ok`
 * hiện số kể cả `0p` (Garmin báo không ngủ trưa) và kể cả khi danh sách giấc rỗng; `no_data` mà có giấc thì
 * cộng thời lượng các giấc, không có giấc thì ghi `Không có dữ liệu`. Không bao giờ đổi thiếu thành 0.
 */
export function SleepNaps({ screen }: { screen: SleepScreenResponse }) {
  const total = viewMetric(screen.metrics, "nap.total");
  const naps = [...screen.naps].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
  const listed = naps.length > 0;
  const totalMinutes =
    total.status === "ok" && total.value !== null ? total.value : listed ? naps.reduce((sum, nap) => sum + nap.durationMin, 0) : null;
  const totalText = total.status === "ok" ? total.text : totalMinutes !== null ? formatDuration(totalMinutes) : null;
  const spokenTotal = totalMinutes !== null ? `tổng ${spokenDuration(totalMinutes)}` : "";
  const noNap = !listed && totalMinutes === 0;
  return (
    <Card data-slot="naps" role="region" aria-labelledby="tieu-de-ngu-trua">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <CardTitle id="tieu-de-ngu-trua">Ngủ trưa</CardTitle>
        {total.status === "unsupported" ? (
          <span className="text-footnote text-text-subtle">{UNSUPPORTED_TEXT}</span>
        ) : totalText === null ? (
          <span className="text-footnote text-text-subtle">{NO_DATA_TEXT}</span>
        ) : (
          <span aria-hidden="true" className="font-numeric text-headline tabular-nums text-text">
            {totalText}
          </span>
        )}
      </div>
      {spokenTotal ? <p className="sr-only">{spokenTotal}</p> : null}
      {listed ? (
        <ul className="flex min-w-0 flex-col">
          {naps.map((nap) => (
            <li key={nap.startAt} className="flex min-h-6 items-center text-footnote text-text">
              <span aria-hidden="true">{`${formatTime(new Date(nap.startAt))}–${formatTime(new Date(nap.endAt))} · ${formatDuration(nap.durationMin)}`}</span>
              <span className="sr-only">{`Từ ${formatTime(new Date(nap.startAt))} tới ${formatTime(new Date(nap.endAt))}, ${spokenDuration(nap.durationMin)}.`}</span>
            </li>
          ))}
        </ul>
      ) : noNap ? (
        <p className="text-footnote text-text-muted">Không có giấc ngủ trưa trong ngày này.</p>
      ) : totalMinutes !== null ? (
        <p className="text-footnote text-text-muted">Chưa có giờ của từng giấc.</p>
      ) : null}
    </Card>
  );
}
