import type { ScoreDay } from "@kinetiq/contracts";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatNumber, formatRange, formatTime } from "@/lib/format";
import { activityTypeLabel, describeLoadDiff, describeStrainTargetCap, LOAD_BAND_LABELS } from "@/lib/scores/explain";
import { DefinitionRows, ExplainNote, ExplainSection } from "./explain-section";

/*
 * Phần riêng của Strain: từng buổi tập (Spec §6.3, §6.4), Strain mục tiêu (§6.5) và tải 7/28 ngày (§7).
 * Chỉ trình bày.
 */

const strainText = (value: number) => formatNumber(value, { fractionDigits: 1 });

export function ActivitiesSection({ activities }: { activities: ScoreDay["strain"]["activities"] }) {
  return (
    <ExplainSection
      id="buoi-tap"
      title="Buổi tập"
      description="Strain từng buổi tính riêng, không cộng lại thành Strain ngày."
    >
      {activities.length === 0 ? (
        <ExplainNote>Ngày này chưa có buổi tập nào.</ExplainNote>
      ) : (
        <ul className="flex min-w-0 flex-col">
          {activities.map((activity, index) => (
            <li
              key={activity.activityId}
              className={
                index > 0
                  ? "flex min-w-0 items-start justify-between gap-3 border-t border-border px-4 py-3"
                  : "flex min-w-0 items-start justify-between gap-3 px-4 py-3"
              }
            >
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="text-body text-text">{activity.name ?? activityTypeLabel(activity.type)}</p>
                <p className="font-numeric text-footnote text-text-muted tabular-nums">
                  {[
                    activity.name ? activityTypeLabel(activity.type) : null,
                    formatTime(new Date(activity.startAt)),
                    formatDuration(activity.durationMin),
                    `TRIMP ${formatNumber(activity.trimp)}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {activity.muscularLoadKg > 0 ? (
                  <p className="font-numeric text-footnote text-text-muted tabular-nums">
                    Tải cơ bắp {formatNumber(activity.muscularLoadKg)} kg
                  </p>
                ) : null}
              </div>
              <p className="flex shrink-0 flex-col items-end">
                <span className="font-numeric text-headline text-strain tabular-nums">{strainText(activity.strain)}</span>
                <span className="text-caption text-text-muted">Strain</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </ExplainSection>
  );
}

export function StrainTargetSection({ day }: { day: Pick<ScoreDay, "recovery" | "strain"> }) {
  const { target } = day.strain;
  const cap = describeStrainTargetCap(day);
  return (
    <ExplainSection id="strain-muc-tieu" title="Strain mục tiêu" description="Theo Hồi phục sáng nay và tải luyện tập.">
      {target ? (
        <div className="flex min-w-0 flex-col gap-1 px-4 py-3">
          <p className="font-numeric text-metric text-strain tabular-nums">{formatRange(target.min, target.max, undefined, { fractionDigits: 1 })}</p>
          {cap ? (
            <p className="text-footnote text-text">
              <span className="font-semibold">Trần an toàn: </span>
              {cap}
            </p>
          ) : null}
        </div>
      ) : (
        <ExplainNote>Có Strain mục tiêu khi Kinetiq có điểm Hồi phục và đủ dữ liệu tải.</ExplainNote>
      )}
    </ExplainSection>
  );
}

export function LoadSection({ load }: { load: ScoreDay["strain"]["load"] }) {
  return (
    <ExplainSection id="tai-7-28" title="Tải 7/28 ngày" description="Chỉ để gợi ý điều chỉnh, không phải cảnh báo chấn thương.">
      {load ? (
        <>
          <div className="flex min-w-0 flex-wrap items-center gap-2 px-4 pt-3">
            <Badge tone="strain">{LOAD_BAND_LABELS[load.band]}</Badge>
            <p className="min-w-0 text-body text-text">{describeLoadDiff(load.diffPct)}</p>
          </div>
          <DefinitionRows
            rows={[
              { label: "Tải 7 ngày", value: formatNumber(load.acute) },
              { label: "Tải 28 ngày", value: formatNumber(load.chronic) },
              { label: "Tỉ lệ 7/28", value: formatNumber(load.acwr, { fractionDigits: 2 }) },
            ]}
          />
        </>
      ) : (
        <ExplainNote>Cần thêm ngày có dữ liệu tập luyện để tính tải 7/28 ngày.</ExplainNote>
      )}
    </ExplainSection>
  );
}
