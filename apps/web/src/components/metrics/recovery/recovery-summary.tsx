import type { MetricBaseline, MetricCode, RecoveryScreenResponse } from "@kinetiq/contracts";
import { MiniRing } from "@/components/charts/mini-ring";
import { Card } from "@/components/ui/card";
import { EMPTY_VALUE, formatTime } from "@/lib/format";
import { baselineNote, NO_DATA_TEXT, numberOf, UNSUPPORTED_TEXT, viewMetric } from "@/lib/metrics/metric-display";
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
  const view = viewMetric(screen.metrics, code);
  const learning = screen.calibration.stage === "learning";
  const note = learning ? null : baselineNote(view, band);

  const spoken =
    view.status !== "ok"
      ? `${label}, ${view.status === "unsupported" ? UNSUPPORTED_TEXT.toLowerCase() : NO_DATA_TEXT.toLowerCase()}.`
      : `${label}, ${view.spoken}${note ? `, ${note.spoken}` : ""}.`;

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt aria-hidden="true" className="text-caption text-text-muted">
        {label}
      </dt>
      <dd className="m-0 flex min-w-0 flex-col gap-0.5">
        <span aria-hidden="true" className="flex min-w-0 flex-wrap items-baseline gap-x-1">
          {view.status === "unsupported" ? (
            <span className="text-footnote text-text-subtle">{UNSUPPORTED_TEXT}</span>
          ) : (
            <>
              <span className={`font-numeric text-headline tabular-nums ${view.status === "ok" ? "text-text" : "text-text-subtle"}`}>
                {view.status === "ok" ? view.text : EMPTY_VALUE}
              </span>
              {view.status === "ok" && view.unit ? <span className="text-footnote text-text-muted">{view.unit}</span> : null}
            </>
          )}
        </span>
        {note ? (
          <span aria-hidden="true" className="text-caption text-text-muted">
            {note.text}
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
  const score = numberOf(screen.metrics, "recovery.score");
  const state = recoveryScoreState(screen.calibration, score);
  const bands = screen.baselineBands;
  return (
    <Card data-slot="summary">
      <div className="flex min-w-0 items-start justify-between gap-3">
        <MiniRing kind="recovery" value={score} state={state} />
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
