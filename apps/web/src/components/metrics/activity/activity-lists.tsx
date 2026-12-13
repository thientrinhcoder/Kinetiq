import { METRIC_CATALOG, type ActivityDetail } from "@kinetiq/contracts";
import { MetricsDetailsSection } from "@/components/metrics/frame";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";
import { spokenDuration, spokenMetricValue } from "@/components/charts/chart-a11y";
import { EMPTY_VALUE, formatDistance, formatDuration, formatNumber, formatPace } from "@/lib/format";
import { viewMetric } from "@/lib/metrics/metric-display";
import { bestSplitLabel, DISTANCE_ACTIVITY_TYPES, formatSplitTime, planStepLabel, splitTypeLabel, strengthCategoryLabel } from "./activity-labels";

/*
 * Bốn danh sách của chi tiết hoạt động: các đoạn, thời gian tốt nhất, bài sức mạnh, giáo án
 * (docs/design/metrics-strain.md mục 2.2, 2.3). Mọi dòng tĩnh; vế nào `null` thì bỏ, không thay bằng 0.
 */

type Split = ActivityDetail["splitSummaries"][number];

/** Khối lượng tạ: số nguyên thì không lẻ (`60`), có lẻ thì một chữ số (`52,5`); không làm tròn mất nửa ký. */
function kgNumber(value: number): string {
  return formatNumber(value, { fractionDigits: Number.isInteger(value) ? 0 : 1 });
}

function splitParts(split: Split): { text: string[]; spoken: string[] } {
  const text: string[] = [];
  const spoken: string[] = [];
  if (split.distanceM !== null) {
    text.push(formatDistance(split.distanceM));
    spoken.push(spokenMetricValue(METRIC_CATALOG["workout.distance"], split.distanceM));
  }
  const pace = formatPace(split.avgSpeedMps);
  if (pace !== EMPTY_VALUE && split.avgSpeedMps !== null) {
    text.push(pace);
    spoken.push(spokenMetricValue(METRIC_CATALOG["workout.speed_avg"], split.avgSpeedMps));
  }
  if (split.avgHr !== null) {
    text.push(`${formatNumber(split.avgHr)} nhịp/phút`);
    spoken.push(spokenMetricValue(METRIC_CATALOG["workout.hr_avg"], split.avgHr));
  }
  return { text, spoken };
}

/** Mục `Các đoạn`: tổng theo loại đoạn Garmin ghi được, giữ thứ tự API. */
export function ActivitySplits({ splits }: { splits: ActivityDetail["splitSummaries"] }) {
  return (
    <div data-slot="splits" className="min-w-0">
      <MetricsDetailsSection title="Các đoạn">
        <p className="text-footnote text-text-muted">Tổng theo loại đoạn Garmin ghi được.</p>
        <ListGroup label="Các đoạn">
          {splits.length === 0 ? (
            <li>
              <ListRow title="Các đoạn" trailing={<span className="text-footnote text-text-subtle">Không có dữ liệu</span>} />
            </li>
          ) : (
            splits.map((split) => {
              const name = `${splitTypeLabel(split.splitType)} · ${split.noOfSplits} đoạn`;
              const parts = splitParts(split);
              return (
                <li key={split.splitType}>
                  <ListRow
                    title={
                      <>
                        <span aria-hidden="true">{name}</span>
                        <span className="sr-only">
                          {[`${splitTypeLabel(split.splitType)}, ${split.noOfSplits} đoạn`, ...parts.spoken, spokenDuration(split.durationMin)].join(", ")}.
                        </span>
                      </>
                    }
                    description={parts.text.length > 0 ? <span aria-hidden="true">{parts.text.join(" · ")}</span> : undefined}
                    value={<span aria-hidden="true">{formatDuration(split.durationMin)}</span>}
                  />
                </li>
              );
            })
          )}
        </ListGroup>
      </MetricsDetailsSection>
    </div>
  );
}

/** Mục `Thời gian tốt nhất`: không dựng cho buổi không có quãng đường mà cũng không có cự ly nào. */
export function ActivityBestSplits({ detail }: { detail: ActivityDetail }) {
  const { bestSplits, type } = detail;
  if (bestSplits.length === 0 && !DISTANCE_ACTIVITY_TYPES.has(type)) return null;
  return (
    <div data-slot="best-splits" className="min-w-0">
      <MetricsDetailsSection title="Thời gian tốt nhất">
        <ListGroup label="Thời gian tốt nhất">
          {bestSplits.length === 0 ? (
            <li>
              <ListRow title="Chưa có cự ly nào đủ dài" />
            </li>
          ) : (
            [...bestSplits]
              .sort((a, b) => a.distanceM - b.distanceM)
              .map((split) => (
                <li key={split.distanceM}>
                  <ListRow title={bestSplitLabel(split.distanceM)} value={formatSplitTime(split.durationSec)} />
                </li>
              ))
          )}
        </ListGroup>
      </MetricsDetailsSection>
    </div>
  );
}

/** Mục `Bài tập sức mạnh`: chỉ dựng khi có bài. `reps` là tổng số lần của mọi hiệp nên không ghi dạng `4 × 8`. */
export function ActivityStrength({ sets }: { sets: ActivityDetail["strengthSets"] }) {
  if (sets.length === 0) return null;
  return (
    <div data-slot="strength" className="min-w-0">
      <MetricsDetailsSection title="Bài tập sức mạnh">
        <ListGroup label="Bài tập sức mạnh">
          {sets.map((set) => {
            const name = strengthCategoryLabel(set.category);
            const maxWeight = set.maxWeightKg === null ? "" : ` · tối đa ${kgNumber(set.maxWeightKg)} kg`;
            const volume = set.volumeKg === null ? null : `${kgNumber(set.volumeKg)} kg`;
            const spokenMax = set.maxWeightKg === null ? "" : `, tối đa ${kgNumber(set.maxWeightKg)} ki lô gam`;
            const spokenVolume = set.volumeKg === null ? "" : `, khối lượng ${kgNumber(set.volumeKg)} ki lô gam`;
            return (
              <li key={`${set.category}-${set.subCategory ?? ""}`}>
                <ListRow
                  title={
                    <>
                      <span aria-hidden="true">{name}</span>
                      <span className="sr-only">
                        {`${name}, ${set.sets} hiệp, ${set.reps} lần${spokenMax}${spokenVolume}.`}
                      </span>
                    </>
                  }
                  description={<span aria-hidden="true">{`${set.sets} hiệp · ${set.reps} lần${maxWeight}`}</span>}
                  value={volume ? <span aria-hidden="true">{volume}</span> : undefined}
                />
              </li>
            );
          })}
        </ListGroup>
      </MetricsDetailsSection>
    </div>
  );
}

/** Mục `Giáo án`: chỉ dựng khi có bước hoặc có mức tuân thủ. */
export function ActivityPlan({ detail }: { detail: ActivityDetail }) {
  const compliance = viewMetric(detail.metrics, "workout.compliance");
  const steps = [...detail.planSteps].sort((a, b) => a.order - b.order);
  if (steps.length === 0 && compliance.status !== "ok") return null;
  return (
    <div data-slot="plan" className="min-w-0">
      <section aria-labelledby="giao-an-tieu-de" className="flex min-w-0 flex-col gap-2">
        <SectionHeader level={2} title="Giáo án" titleId="giao-an-tieu-de" />
        <ListGroup label="Giáo án">
          {compliance.status === "ok" ? (
            <li>
              <ListRow title="Mức tuân thủ giáo án" value={compliance.full} />
            </li>
          ) : null}
          {steps.map((step) => {
            const detailText = [step.durationMin === null ? null : formatDuration(step.durationMin), step.target].filter(Boolean).join(" · ");
            return (
              <li key={step.order}>
                <ListRow title={`Bước ${step.order} · ${planStepLabel(step.type)}`} description={detailText || undefined} />
              </li>
            );
          })}
        </ListGroup>
      </section>
    </div>
  );
}
