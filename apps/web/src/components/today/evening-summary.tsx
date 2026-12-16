import { stressBandOf, type EveningSummary as Summary } from "@kinetiq/contracts";
import { BedDouble, CircleCheck, CircleMinus, Dumbbell, NotebookPen } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { HrZoneBars } from "@/components/charts/hr-zone-bars";
import { energyBand, formatEnergy } from "@/components/score/energy-bands";
import { buttonVariants } from "@/components/ui/button-variants";
import { EMPTY_VALUE, formatDuration, formatNumber } from "@/lib/format";
import { hrZoneTimes } from "@/lib/metrics/hr-zone-minutes";
import { stressBandLabel } from "@/lib/metrics/labels";
import { cn } from "@/lib/utils";
import {
  activityZoneCaption,
  eveningStrainCaption,
  formatStrain,
  INTENSITY_WEEK_LABEL,
  intensityWeekCaption,
  journalNotice,
  sleepNeedDisplay,
  type SummaryDay,
} from "./advice-logic";
import { StrainBar } from "./training-prescription";

/*
 * Thân thẻ khuyến nghị ở khung tối (docs/design/evening-summary.md): ô số, hoạt động trong ngày, phút theo vùng tim
 * của ngày, giờ nên đi ngủ và nhật ký. Mọi số lấy từ `advice.summary`; trường `null` hiện `—` kèm chữ, không bỏ
 * trống. Phần vùng tim chỉ hiện khi ngày có buổi tập ghi số vùng (`hrZones`; tổng kết cũ không có thì ẩn).
 */

function Tile({
  label,
  value,
  caption,
  valueClassName,
  className,
  children,
}: {
  label: string;
  value: ReactNode;
  caption?: string | null;
  valueClassName?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5 rounded-md bg-surface-raised px-3 py-2.5", className)}>
      <dt className="text-caption text-text-muted">{label}</dt>
      <dd className={cn("font-numeric text-title-3 font-bold text-text tabular-nums", valueClassName)}>{value}</dd>
      {caption ? <dd className="text-caption text-text-muted">{caption}</dd> : null}
      {children ? <dd className="pt-1.5">{children}</dd> : null}
    </div>
  );
}

const Empty = () => <span className="text-text-subtle">{EMPTY_VALUE}</span>;

export interface EveningSummaryProps {
  summary: Summary;
  day: SummaryDay;
}

export function EveningSummary({ summary, day }: EveningSummaryProps) {
  const { strain, steps, intensityWeek, stressAvg, energyNow, activities, bedtime } = summary;
  const stress = stressAvg === null ? null : Math.round(stressAvg);
  const energy = energyBand(energyNow);
  const sleepNeed = sleepNeedDisplay(summary);
  const journal = journalNotice(summary.journal, day);
  const dayZones = hrZoneTimes(summary.hrZones);

  return (
    <div data-part="summary" className="flex min-w-0 flex-col gap-3">
      <dl className="grid min-w-0 grid-cols-2 gap-2">
        <Tile
          label="Strain"
          className="col-span-2"
          value={strain.value === null ? <Empty /> : formatStrain(strain.value)}
          valueClassName={strain.value === null ? undefined : "text-strain"}
          caption={eveningStrainCaption(strain)}
        >
          {strain.value === null ? null : <StrainBar value={strain.value} target={strain.target} />}
        </Tile>
        <Tile label="Bước" value={steps === null ? <Empty /> : formatNumber(steps)} />
        <Tile
          label={INTENSITY_WEEK_LABEL}
          value={
            intensityWeek === null ? (
              <Empty />
            ) : (
              <>
                {formatNumber(intensityWeek.doneMin)}
                <span className="text-footnote font-normal text-text-muted">/{formatNumber(intensityWeek.goalMin)}</span>
              </>
            )
          }
          caption={intensityWeekCaption(intensityWeek)}
        />
        <Tile
          label="Căng thẳng trung bình"
          value={stress === null ? <Empty /> : formatNumber(stress)}
          caption={stress === null ? null : stressBandLabel(stressBandOf(stress))}
        />
        <Tile
          label="Năng lượng (Kinetiq)"
          value={energy === null ? <Empty /> : formatEnergy(energyNow)}
          caption={energy?.label ?? null}
        />
      </dl>

      <section aria-labelledby="tong-ket-hoat-dong" className="flex min-w-0 flex-col gap-1">
        <h3 id="tong-ket-hoat-dong" className="text-footnote font-semibold text-text-muted">
          Hoạt động trong ngày
        </h3>
        {activities.length === 0 ? (
          <p className="text-footnote text-text-muted">Không có buổi tập nào.</p>
        ) : (
          <ul className="flex min-w-0 flex-col">
            {activities.map((activity, index) => (
              <li key={`${activity.startTime}-${index}`} className="flex min-h-touch min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-raised text-text-muted"
                >
                  <Dumbbell className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="truncate text-body text-text">{activity.label}</p>
                  <p className="text-footnote text-text-muted tabular-nums">
                    {[activity.startTime, formatDuration(activity.durationMin), activityZoneCaption(activity)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {activity.strain === null ? null : (
                  <p className="shrink-0 text-right">
                    <span className="font-numeric text-body font-semibold text-strain tabular-nums">
                      {formatStrain(activity.strain)}
                    </span>{" "}
                    <span className="text-caption text-text-muted">Strain</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {dayZones === null ? null : (
        <div data-part="hr-zones" className="min-w-0 border-t border-border pt-3">
          <HrZoneBars zones={dayZones} title="Vùng nhịp tim trong ngày" id="tong-ket-vung-tim" headingLevel={3} embedded />
        </div>
      )}

      {bedtime !== null ? (
        <div data-part="bedtime" className="flex min-w-0 items-start gap-3 border-t border-border pt-3">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-raised text-text-muted"
          >
            <BedDouble className="size-5" />
          </span>
          <p className="pt-1 text-body text-text">
            Nên đi ngủ lúc <span className="font-semibold tabular-nums">{bedtime}</span>
            {sleepNeed ? ` để đủ ${sleepNeed}` : ""}.
          </p>
        </div>
      ) : null}

      {journal.kind === "prompt" ? (
        <div
          data-part="journal"
          className="flex min-w-0 flex-wrap items-center gap-3 rounded-md border border-border-strong bg-surface-raised px-3.5 py-3"
        >
          <NotebookPen aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
          <div className="flex min-w-0 flex-1 basis-40 flex-col gap-0.5 text-footnote">
            <p className="font-semibold text-text">{journal.title}</p>
            <p className="text-text-muted">{journal.description}</p>
          </div>
          <Link href="/nhat-ky" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            Ghi ngay
          </Link>
        </div>
      ) : (
        <p data-part="journal" className="flex items-center gap-1.5 text-footnote text-text-muted">
          {journal.state === "filled" ? (
            <CircleCheck aria-hidden="true" className="size-4 shrink-0" />
          ) : journal.state === "skipped" ? (
            <CircleMinus aria-hidden="true" className="size-4 shrink-0" />
          ) : null}
          {journal.text}
        </p>
      )}
    </div>
  );
}
