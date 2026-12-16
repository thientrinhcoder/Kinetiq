"use client";

import type { WeeklySummary } from "@kinetiq/contracts";
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDashed,
  HeartPulse,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { HrZoneBars } from "@/components/charts/hr-zone-bars";
import { ErrorState, LoadingState } from "@/components/states";
import { cardVariants } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  CHECKLIST_TITLE,
  FIRST_WEEKLY_SUMMARY_NOTE,
  NEXT_WEEK_TITLE,
  NO_ALERTS_TEXT,
  NO_HABITS_TEXT,
  WEEKLY_SUMMARY_ANCHOR,
  WEEKLY_SUMMARY_TITLE,
  habitSentences,
  nextWeekGuidance,
  summaryRows,
  weekAnnouncement,
  weekNavigation,
  weekSubtitle,
  weeklyAlertLines,
  weeklyChecklist,
  weeklyZoneTimes,
  type NextWeekGuidance,
  type WeeklyChecklist,
  type WeeklyAlertLevel,
} from "./weekly-summary-logic";

export type WeeklySummaryState =
  | { status: "loading" }
  | { status: "error"; retrying: boolean }
  | { status: "ready"; summaries: WeeklySummary[] };

const TITLE_ID = "tk-tieu-de";

const ALERT_ICONS: Record<WeeklyAlertLevel, { icon: LucideIcon; className: string }> = {
  doctor: { icon: Stethoscope, className: "text-danger" },
  warning: { icon: TriangleAlert, className: "text-danger" },
  notice: { icon: CircleAlert, className: "text-recovery-fair" },
};

/**
 * Khối `Liều tập tuần này`: mỗi mục bảng kiểm một hàng (biểu tượng đạt/chưa đạt, nhãn, số, chữ trạng thái), cuối là
 * hàng VO2max. Chữ `đạt` / `chưa đạt` mang nghĩa, biểu tượng chỉ nhắc lại.
 */
function ChecklistBlock({ checklist }: { checklist: WeeklyChecklist }) {
  return (
    <section aria-labelledby="tk-lieu-tap" data-part="checklist" className="flex flex-col gap-1.5 border-t border-border py-2.5">
      <h3 id="tk-lieu-tap" className="text-footnote font-semibold text-text-muted">
        {CHECKLIST_TITLE}
      </h3>
      <ul className="flex flex-col">
        {checklist.rows.map((row) => {
          const Icon = row.met ? CircleCheck : CircleDashed;
          return (
            <li
              key={row.code}
              data-met={row.met}
              className="flex items-start gap-2 border-t border-border py-1.5 text-body first:border-t-0"
            >
              <Icon
                aria-hidden="true"
                className={cn("mt-0.5 size-5 shrink-0", row.met ? "text-success" : "text-text-subtle")}
              />
              <span className="min-w-0 flex-1">{row.label}</span>
              <span className="text-right whitespace-nowrap tabular-nums">
                {row.value}
                <span className={cn("text-footnote", row.met ? "text-text-muted" : "font-semibold text-text")}>
                  {` · ${row.status}`}
                </span>
              </span>
            </li>
          );
        })}
        <li data-part="vo2max" className="flex items-start gap-2 border-t border-border py-1.5 text-body">
          <HeartPulse aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-text-subtle" />
          <span className="min-w-0 flex-1">VO2max</span>
          <span className="text-right whitespace-nowrap tabular-nums">{checklist.vo2max}</span>
        </li>
      </ul>
    </section>
  );
}

/** Khối `Tuần sau nên tập`: câu của tin Telegram và bảng tỷ lệ tuần này so với mục tiêu của ba nhóm vùng. */
function NextWeekBlock({ guidance }: { guidance: NextWeekGuidance }) {
  return (
    <section aria-labelledby="tk-tuan-sau" className="flex flex-col gap-1.5 border-t border-border py-2.5">
      <h3 id="tk-tuan-sau" className="text-footnote font-semibold text-text-muted">
        {NEXT_WEEK_TITLE}
      </h3>
      <p className="flex items-start gap-2 text-body">
        <HeartPulse aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-strain" />
        <span className="min-w-0">{guidance.sentence}</span>
      </p>
      {guidance.rows.length === 0 ? null : (
        <table className="w-full text-footnote tabular-nums">
          <caption className="sr-only">Tỷ lệ phút theo nhóm vùng tim tuần này so với mục tiêu</caption>
          <thead>
            <tr className="text-text-muted">
              <th scope="col" className="py-1 text-left font-normal">
                Nhóm vùng
              </th>
              <th scope="col" className="py-1 text-right font-normal">
                Tuần này
              </th>
              <th scope="col" className="py-1 pl-3 text-right font-normal">
                Mục tiêu
              </th>
            </tr>
          </thead>
          <tbody>
            {guidance.rows.map((row) => (
              <tr key={row.key} data-focus={row.focus || undefined} className="border-t border-border">
                <th scope="row" className={cn("py-1.5 text-left font-normal", row.focus ? "text-text" : "text-text-muted")}>
                  {row.label}
                  {row.focus ? <span className="font-semibold"> · nên bù</span> : null}
                </th>
                <td className={cn("py-1.5 text-right", row.focus ? "font-semibold text-text" : "text-text")}>{row.actual}</td>
                <td className="py-1.5 pl-3 text-right text-text-muted">{row.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** Thẻ Tổng kết tuần trong `/nhat-ky` (`#tong-ket-tuan`): tuần mới nhất trước, đổi tuần trong 4 tuần đã tải. */
export function WeeklySummaryCard({ state, onRetry }: { state: WeeklySummaryState; onRetry: () => void }) {
  if (state.status === "loading") {
    return (
      <LoadingState title="Đang tải tổng kết tuần…">
        <Skeleton shape="block" className="h-105" />
      </LoadingState>
    );
  }
  if (state.status === "error") {
    return (
      <ErrorState
        layout="section"
        headingLevel={2}
        title="Không tải được tổng kết tuần"
        retrying={state.retrying}
        onRetry={onRetry}
      />
    );
  }
  if (state.summaries.length === 0) {
    return (
      <section className={cardVariants()} id={WEEKLY_SUMMARY_ANCHOR} aria-labelledby={TITLE_ID} data-slot="weekly-summary">
        <h2 id={TITLE_ID} className="text-title-3">
          {WEEKLY_SUMMARY_TITLE}
        </h2>
        <p className="flex items-start gap-2 text-body text-text-muted">
          <CalendarClock aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          {FIRST_WEEKLY_SUMMARY_NOTE}
        </p>
      </section>
    );
  }
  return <WeeklySummaryWeeks summaries={state.summaries} />;
}

function WeeklySummaryWeeks({ summaries }: { summaries: WeeklySummary[] }) {
  const [index, setIndex] = useState(0);
  const [announce, setAnnounce] = useState("");
  const current = summaries[Math.min(index, summaries.length - 1)];
  if (!current) return null;
  const nav = weekNavigation(summaries, index);
  const goTo = (next: number) => {
    const target = summaries[next];
    if (!target) return;
    setIndex(next);
    setAnnounce(weekAnnouncement(target));
  };
  const habits = habitSentences(current);
  const alerts = weeklyAlertLines(current.alerts);
  const zones = weeklyZoneTimes(current);
  const guidance = nextWeekGuidance(current);
  const checklist = weeklyChecklist(current);

  return (
    <section className={cardVariants()} id={WEEKLY_SUMMARY_ANCHOR} aria-labelledby={TITLE_ID} data-slot="weekly-summary">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id={TITLE_ID} className="text-title-3">
            {WEEKLY_SUMMARY_TITLE}
          </h2>
          <p className="text-footnote text-text-muted tabular-nums">{weekSubtitle(current)}</p>
        </div>
        <div className="-mr-2.5 flex shrink-0">
          <IconButton
            label={nav.older.label}
            icon={<ChevronLeft />}
            disabled={nav.older.disabled}
            onClick={() => goTo(index + 1)}
          />
          <IconButton
            label={nav.newer.label}
            icon={<ChevronRight />}
            disabled={nav.newer.disabled}
            onClick={() => goTo(index - 1)}
          />
        </div>
      </div>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <div key={current.weekStart} className="flex animate-fade-in flex-col">
        <dl>
          {summaryRows(current).map((row) => {
            const Trend = row.note?.trend === "up" ? TrendingUp : row.note?.trend === "down" ? TrendingDown : null;
            return (
              <div
                key={row.key}
                className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 border-t border-border py-2.5"
              >
                <dt className="min-w-0 text-body text-text-muted">{row.label}</dt>
                <dd
                  className={cn(
                    "text-right text-headline whitespace-nowrap tabular-nums",
                    row.strain ? "text-strain" : row.value === "—" ? "text-text-subtle" : "text-text",
                  )}
                >
                  {row.value}
                </dd>
                {row.note ? (
                  <dd className="col-span-2 flex items-start gap-1.5 text-footnote text-text-muted">
                    {Trend ? <Trend aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> : null}
                    <span className="min-w-0">{row.note.text}</span>
                  </dd>
                ) : null}
              </div>
            );
          })}
        </dl>

        {zones === null ? null : (
          <div data-part="hr-zones" className="border-t border-border py-2.5">
            <HrZoneBars zones={zones} title="Phút theo vùng tim" id="tk-vung-tim" headingLevel={3} embedded />
          </div>
        )}
        {checklist === null ? null : <ChecklistBlock checklist={checklist} />}
        {guidance === null ? null : <NextWeekBlock guidance={guidance} />}

        <div className="flex flex-col gap-1 border-t border-border pt-2.5">
          <h3 className="text-footnote font-semibold text-text-muted">Thói quen</h3>
          {habits.length === 0 ? (
            <p className="text-body">{NO_HABITS_TEXT}</p>
          ) : (
            habits.map((sentence) => (
              <p key={sentence} className="text-body">
                {sentence}
              </p>
            ))
          )}
          <h3 className="mt-1.5 text-footnote font-semibold text-text-muted">Cảnh báo trong tuần</h3>
          {alerts.length === 0 ? (
            <p className="text-body">{NO_ALERTS_TEXT}</p>
          ) : (
            alerts.map((alert) => {
              const { icon: Icon, className } = ALERT_ICONS[alert.level];
              return (
                <p key={alert.code} className="flex items-start gap-2 text-body">
                  <Icon aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", className)} />
                  <span className="min-w-0">{alert.text}</span>
                </p>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
