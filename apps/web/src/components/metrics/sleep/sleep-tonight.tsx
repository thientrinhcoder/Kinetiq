import type { SleepScreenResponse } from "@kinetiq/contracts";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { Card, CardTitle } from "@/components/ui/card";
import { viewMetric } from "@/lib/metrics/metric-display";

/**
 * Khối `Tối nay` (docs/design/metrics-sleep.md mục 2.2): giờ nên đi ngủ của đêm đang xem, khung giờ và nhu
 * cầu ngủ do Garmin gợi ý. Vế nào không có số thì bỏ; không có giờ nên đi ngủ thì nói thẳng chưa tính được.
 */
export function SleepTonight({ screen, today }: { screen: SleepScreenResponse; today: string }) {
  const { metrics, date } = screen;
  const title = date === today ? "Đêm nay" : `Tối ${formatDayMonth(date)}`;
  const bedtime = viewMetric(metrics, "sleep.bedtime_recommended");
  const window = viewMetric(metrics, "sleep.vendor_bedtime_window");
  const need = viewMetric(metrics, "sleep_need.vendor_next");

  const hints: Array<{ text: string; spoken: string }> = [];
  if (window.status === "ok") hints.push({ text: `Garmin gợi ý ${window.text}`, spoken: `Garmin gợi ý ${window.spoken}.` });
  if (need.status === "ok") {
    hints.push({ text: `Nhu cầu ngủ đêm nay (Garmin) ${need.text}`, spoken: `Nhu cầu ngủ đêm nay theo Garmin ${need.spoken}.` });
  }

  return (
    <Card data-slot="tonight" role="region" aria-labelledby="tieu-de-toi-nay">
      <CardTitle id="tieu-de-toi-nay">{title}</CardTitle>
      {bedtime.status === "ok" ? (
        <p className="flex min-w-0 flex-col gap-0.5">
          <span aria-hidden="true" className="text-footnote text-text-muted">
            Nên đi ngủ lúc
          </span>
          <span aria-hidden="true" className="font-numeric text-title-2 text-sleep tabular-nums">
            {bedtime.text}
          </span>
          <span className="sr-only">{`Nên đi ngủ lúc ${bedtime.text}.`}</span>
        </p>
      ) : (
        <p className="text-body text-text">Chưa tính được giờ nên đi ngủ</p>
      )}
      {hints.length > 0 ? (
        <>
          <p aria-hidden="true" className="text-caption text-text-subtle">
            {hints.map((hint) => hint.text).join(" · ")}
          </p>
          <p className="sr-only">{hints.map((hint) => hint.spoken).join(" ")}</p>
        </>
      ) : null}
    </Card>
  );
}
