import { METRIC_CATALOG, type MetricValue } from "@kinetiq/contracts";
import { spokenDuration } from "@/components/charts/chart-a11y";
import { Card } from "@/components/ui/card";
import { metricMinutes } from "@/lib/format";
import { numberOf } from "@/lib/metrics/metric-display";
import {
  GARMIN_DURATION_ROWS,
  GARMIN_SUMMARY_CODES,
  garminHasNoData,
  garminText,
  STRESS_VENDOR_NOTE,
} from "./stress-format";

const TITLE_ID = "so-garmin-doi-chieu";
const DURATIONS_ID = "thoi-gian-theo-muc-garmin";

const NO_DATA = <span className="text-text-subtle">Không có dữ liệu</span>;

export interface StressVendorCardProps {
  metrics: ReadonlyArray<MetricValue>;
}

/** Khối 2: số stress của Garmin để đối chiếu; không ô màu để khỏi lẫn với dải của Căng thẳng Kinetiq. */
export function StressVendorCard({ metrics }: StressVendorCardProps) {
  const noData = garminHasNoData(metrics);
  return (
    <Card data-slot="stress-vendor" aria-labelledby={TITLE_ID} role="group">
      <h3 id={TITLE_ID} className="text-headline text-text">
        Số của Garmin để đối chiếu
      </h3>
      {noData ? (
        <p className="text-footnote text-text-muted">Garmin chưa trả số stress cho ngày này.</p>
      ) : (
        <>
          <dl className="flex min-w-0 flex-col gap-1">
            {GARMIN_SUMMARY_CODES.map((code) => (
              <div key={code} className="flex min-h-6 min-w-0 items-baseline justify-between gap-3">
                <dt className="min-w-0 text-footnote text-text-muted">{METRIC_CATALOG[code].nameVi}</dt>
                <dd className="shrink-0 font-numeric text-footnote text-text tabular-nums">{garminText(metrics, code) ?? NO_DATA}</dd>
              </div>
            ))}
          </dl>
          <hr className="border-border" />
          <p id={DURATIONS_ID} className="text-caption text-text-muted">
            Thời gian theo mức (Garmin)
          </p>
          <dl aria-labelledby={DURATIONS_ID} className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-1">
            {GARMIN_DURATION_ROWS.map(([code, label]) => {
              const text = garminText(metrics, code);
              const seconds = numberOf(metrics, code);
              return (
                <div key={code} className="flex min-h-5 min-w-0 items-baseline gap-1.5 text-caption">
                  <dt className="min-w-0 text-text-muted">{label}</dt>
                  <dd className="font-numeric text-text tabular-nums">
                    {text === null || seconds === null ? (
                      NO_DATA
                    ) : (
                      <>
                        <span aria-hidden="true">{text}</span>
                        <span className="sr-only">{spokenDuration(metricMinutes(METRIC_CATALOG[code], seconds))}</span>
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
      <p className="text-caption text-text-subtle">{STRESS_VENDOR_NOTE}</p>
    </Card>
  );
}
