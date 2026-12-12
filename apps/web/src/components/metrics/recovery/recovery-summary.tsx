import { METRIC_CATALOG, type MetricBaseline, type MetricCode, type RecoveryScreenResponse } from "@kinetiq/contracts";
import { spokenDelta, spokenMetricValue } from "@/components/charts/chart-a11y";
import { MiniRing } from "@/components/charts/mini-ring";
import { Card } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import {
  baselineDelta,
  baselineDeltaText,
  displayMetric,
  findMetric,
  metricNumber,
  NO_DATA_TEXT,
  UNSUPPORTED_TEXT,
} from "@/lib/metrics/metric-values";
import { recoveryScoreState } from "./recovery-model";

interface StatCellProps {
  code: MetricCode;
  label: string;
  screen: RecoveryScreenResponse;
  /** Dải nền của ngày từ `baselineBands` khi mã không mang nền riêng. */
  band: MetricBaseline | null;
}

/** Ô số `HRV đêm qua 58 ms` kèm dòng so với nền khi đã có nền (đang học thì không có dòng này). */
function StatCell({ code, label, screen, band }: StatCellProps) {
  const metric = findMetric(screen.metrics, code);
  const display = displayMetric(metric, code);
  const spec = METRIC_CATALOG[code];
  const learning = screen.calibration.stage === "learning";
  const delta = learning ? null : baselineDelta(metric, metric?.baseline ?? band);
  const deltaLine = baselineDeltaText(code, delta);
  const value = metricNumber(metric);

  const spoken =
    value === null
      ? `${label}, ${display.status === "unsupported" ? UNSUPPORTED_TEXT.toLowerCase() : NO_DATA_TEXT.toLowerCase()}.`
      : `${label}, ${spokenMetricValue(spec, value)}${delta === null ? "" : `, ${spokenDelta(spec, delta)} so với nền`}.`;

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt aria-hidden="true" className="text-caption text-text-muted">
        {label}
      </dt>
      <dd className="m-0 flex min-w-0 flex-col gap-0.5">
        <span aria-hidden="true" className="flex min-w-0 flex-wrap items-baseline gap-x-1">
          {display.status === "unsupported" ? (
            <span className="text-footnote text-text-subtle">{UNSUPPORTED_TEXT}</span>
          ) : (
            <>
              <span className={`font-numeric text-headline tabular-nums ${value === null ? "text-text-subtle" : "text-text"}`}>
                {display.parts.text}
              </span>
              {display.parts.unit ? <span className="text-footnote text-text-muted">{display.parts.unit}</span> : null}
            </>
          )}
        </span>
        {deltaLine ? (
          <span aria-hidden="true" className="text-caption text-text-muted">
            {deltaLine}
          </span>
        ) : null}
        <span className="sr-only">{spoken}</span>
      </dd>
    </div>
  );
}

export interface RecoverySummaryProps {
  screen: RecoveryScreenResponse;
}

/**
 * Thẻ tóm tắt (docs/design/metrics-recovery.md mục 1, metrics-sleep.md mục 1.3): vòng Hồi phục `sm` không
 * bấm được, mốc cập nhật, hai ô số HRV đêm qua và nhịp tim nghỉ có dòng so với nền.
 */
export function RecoverySummary({ screen }: RecoverySummaryProps) {
  const score = findMetric(screen.metrics, "recovery.score");
  const state = recoveryScoreState(screen.calibration, score);
  const bands = screen.baselineBands;
  return (
    <Card data-slot="summary">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <MiniRing kind="recovery" value={metricNumber(score)} state={state} />
        <span className="shrink-0 text-caption text-text-subtle">
          {screen.updatedAt ? `Cập nhật lúc ${formatTime(new Date(screen.updatedAt))}` : "Chưa đồng bộ"}
        </span>
      </div>
      <dl className="m-0 grid grid-cols-2 gap-3">
        <StatCell code="hrv.night_avg" label="HRV đêm qua" screen={screen} band={bands?.hrv ?? null} />
        <StatCell code="hr.resting" label="Nhịp tim nghỉ" screen={screen} band={bands?.restingHr ?? null} />
      </dl>
    </Card>
  );
}
