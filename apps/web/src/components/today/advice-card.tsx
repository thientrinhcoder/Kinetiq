import type { AiSettings, DayAdvice, TodayResponse } from "@kinetiq/contracts";
import {
  CalendarClock,
  ChevronRight,
  CircleAlert,
  CircleSlash,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { dayProgress } from "@/components/score/score-state";
import { roundScore } from "@/components/score/score-bands";
import { Badge, RecoveryBadge, getRecoveryLevel } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { Card, CardHeader } from "@/components/ui/card";
import type { MockScenario } from "@/lib/data-source";
import { cn } from "@/lib/utils";
import {
  adviceHeading,
  fallbackNotice,
  morningZoneLine,
  safetyTitle,
  showsWindowSwitch,
  summaryDayOf,
  visibleSectionLines,
  type FallbackNotice,
} from "./advice-logic";
import { AdviceAiInvite } from "./advice-ai-invite";
import {
  AdviceHeadline,
  AdviceInsightBlock,
  AdviceInsightProvider,
  AdviceSourceLabel,
  AdviceWarnings,
  AdviceWorkoutSlot,
} from "./advice-insight";
import { insightPlan, showsAiInvite } from "./advice-insight-logic";
import { AdviceSection } from "./advice-section";
import { AdviceWindowSwitch } from "./advice-window-switch";
import { EveningSummary } from "./evening-summary";
import { buildAlertBlock, type AlertBlock } from "./recommendation-alert";
import { StrainSoFar, TrainingPrescription } from "./training-prescription";

/*
 * Thẻ khuyến nghị theo khung giờ của màn Hôm nay (docs/design/advice-card.md, evening-summary.md). Chỉ trình bày
 * `TodayResponse.advice`: mọi số trên thẻ là `figures`, `prescription`, `summary` của cùng bản lời khuyên mà tin
 * Telegram buổi sáng dựng từ đó, nên số trên thẻ và chữ tin luôn khớp. Thứ tự: cảnh báo, hàng `h2`, bộ chọn khung,
 * headline, bản lùi, dải an toàn, nhận định và lưu ý của AI (docs/design/advice-insight.md), Strain đã đạt (khung chiều), các phần
 * hoặc tổng kết ngày, chân thẻ.
 */

const TITLE_ID = "khuyen-nghi-tieu-de";

export interface AdviceCardProps {
  advice: DayAdvice;
  /** `recommendation.facts.zoneGuidance` và `checklist` cho dòng vì sao chọn vùng tim của bản sáng. */
  data: Pick<TodayResponse, "scores" | "calibration" | "updatedAt" | "recommendation">;
  /** Ngày đang xem (`?ngay=`) và hôm nay theo giờ Việt Nam. */
  viewedDate: string;
  today: string;
  /** Tham số giữ lại khi đổi khung, ví dụ `kich-ban`. */
  keep?: Record<string, string>;
  /** Cài đặt AI đọc cùng lúc dựng trang; `null` khi không đọc được thì không có khối AI. */
  aiSettings?: AiSettings | null;
  scenario?: MockScenario;
  className?: string;
}

function HeaderBadge({ data }: Pick<AdviceCardProps, "data">) {
  const { calibration, scores } = data;
  if (calibration.stage === "learning") {
    const days = dayProgress(calibration);
    return (
      <Badge tone="neutral" size="sm" icon={<CalendarClock />}>
        {`Đang học ${days.collected}/${days.required} ngày`}
      </Badge>
    );
  }
  const recovery = roundScore("recovery", scores.recovery.value);
  if (recovery === null) {
    return (
      <Badge tone="neutral" size="sm" icon={<CircleSlash />}>
        Chưa có Hồi phục
      </Badge>
    );
  }
  return <RecoveryBadge level={getRecoveryLevel(recovery)} size="sm" />;
}

function alertLook(block: AlertBlock): { icon: LucideIcon; classes: string; iconClasses: string } {
  if (block.seeDoctor) return { icon: Stethoscope, classes: "border-danger bg-recovery-low-soft", iconClasses: "text-danger" };
  if (block.level === "warning") return { icon: TriangleAlert, classes: "border-danger bg-recovery-low-soft", iconClasses: "text-danger" };
  return { icon: CircleAlert, classes: "border-recovery-fair bg-recovery-fair-soft", iconClasses: "text-recovery-fair" };
}

/** Cảnh báo ở đầu thẻ; mức có trong chữ tiêu đề và biểu tượng khác hình, không chỉ dựa vào màu. */
function AlertNotice({ block }: { block: AlertBlock }) {
  const { icon: Icon, classes, iconClasses } = alertLook(block);
  // Không dùng role="alert": đây là nội dung lúc mở màn, không phải sự kiện vừa xảy ra.
  return (
    <div
      data-part="alert"
      data-level={block.seeDoctor ? "see-doctor" : block.level}
      className={cn("flex min-w-0 items-start gap-3 rounded-md border px-3.5 py-3", classes)}
    >
      <Icon aria-hidden="true" className={cn("mt-px size-5 shrink-0", iconClasses)} />
      <div className="flex min-w-0 flex-col gap-0.5 text-footnote text-text">
        <p className="font-semibold">{block.title}</p>
        {block.lines.map((line) => (
          <p key={line.spoken}>
            <span aria-hidden="true">{line.visible}</span>
            <span className="sr-only">{line.spoken}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

function FallbackBlock({ notice }: { notice: FallbackNotice }) {
  return (
    <div
      data-part="fallback"
      className="flex min-w-0 items-start gap-3 rounded-md border border-border-strong bg-surface-raised px-3.5 py-3"
    >
      <RefreshCw aria-hidden="true" className="mt-px size-5 shrink-0 text-text-muted" />
      <div className="flex min-w-0 flex-col gap-0.5 text-footnote">
        <p className="font-semibold text-text">{notice.title}</p>
        <p className="text-text-muted">{notice.description}</p>
      </div>
    </div>
  );
}

function SafetyStrip({ advice }: { advice: DayAdvice }) {
  const title = safetyTitle(advice.safety);
  if (title === null) return null;
  const notes = [...new Set(advice.safety.map((rule) => rule.note))];
  return (
    <div data-part="safety" className="flex min-w-0 items-start gap-3 rounded-md bg-surface-raised px-3.5 pt-3">
      <ShieldCheck aria-hidden="true" className="mt-px size-5 shrink-0 text-text-muted" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-footnote font-semibold text-text">{title}</p>
        <ul className="flex flex-col gap-0.5 text-footnote text-text-muted">
          {notes.map((note) => (
            <li key={note} className="flex gap-1.5">
              <span aria-hidden="true" className="text-text-subtle">
                –
              </span>
              <span className="min-w-0">{note}</span>
            </li>
          ))}
        </ul>
        <Link
          href="/toi#gioi-han"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5 self-start")}
        >
          Xem hồ sơ an toàn
          <ChevronRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function AdviceCard({ advice, data, viewedDate, today, keep, aiSettings = null, scenario, className }: AdviceCardProps) {
  const heading = adviceHeading(advice, viewedDate, today);
  const alert = buildAlertBlock(advice.alerts);
  const fallback = fallbackNotice(advice, data.scores.recovery, data.updatedAt, today);
  const { prescription } = advice;
  const { zoneGuidance, checklist } = data.recommendation.facts;
  const plan = insightPlan(advice, aiSettings, today);
  const zoneLine = morningZoneLine(advice, zoneGuidance, viewedDate, fallback !== null, checklist);

  return (
    <section
      id="khuyen-nghi"
      data-slot="advice"
      data-window={advice.window}
      data-date={advice.date}
      aria-labelledby={TITLE_ID}
      className={cn("min-w-0", className)}
    >
      <AdviceInsightProvider
        key={`${advice.date}-${advice.window}`}
        plan={plan}
        date={advice.date}
        window={advice.window}
        scenario={scenario}
      >
        <Card>
          {alert ? <AlertNotice block={alert} /> : null}
          <CardHeader data-part="header" className="items-center">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h2 id={TITLE_ID} tabIndex={-1} className="min-w-0 rounded-xs text-footnote font-semibold text-text-muted">
                {heading.title}
              </h2>
              {heading.caption ? <p className="text-caption text-text-subtle">{heading.caption}</p> : null}
            </div>
            <HeaderBadge data={data} />
          </CardHeader>
          {showsWindowSwitch(advice, today) ? <AdviceWindowSwitch advice={advice} keep={keep} /> : null}
          <div className="flex min-w-0 animate-fade-in flex-col gap-3" key={`${advice.date}-${advice.window}`}>
            <AdviceHeadline>{advice.headline}</AdviceHeadline>
            {fallback ? <FallbackBlock notice={fallback} /> : null}
            <SafetyStrip advice={advice} />
            <AdviceInsightBlock />
            <AdviceWarnings />
            {advice.window === "training" && prescription ? <StrainSoFar prescription={prescription} /> : null}
            {advice.sections.length > 0 ? (
              <div className="flex min-w-0 flex-col">
                {advice.sections.map((section, index) => (
                  <AdviceSection
                    key={section.kind}
                    section={section}
                    first={index === 0}
                    lines={
                      section.kind === "training" && zoneLine !== null
                        ? [...visibleSectionLines(section, advice), zoneLine]
                        : visibleSectionLines(section, advice)
                    }
                    lead={
                      section.kind === "training" ? (
                        <AdviceWorkoutSlot window={advice.window}>
                          {prescription ? <TrainingPrescription prescription={prescription} window={advice.window} /> : null}
                        </AdviceWorkoutSlot>
                      ) : undefined
                    }
                    // Hồ sơ an toàn có điều chỉnh thì dòng của luật là lời dặn an toàn: vẫn giữ cạnh buổi AI soạn.
                    linesWithAi={advice.safety.length > 0 ? visibleSectionLines(section, advice) : []}
                  />
                ))}
              </div>
            ) : null}
            {advice.summary ? (
              <EveningSummary summary={advice.summary} day={summaryDayOf(advice.date, viewedDate, today)} />
            ) : null}
          </div>
          {showsAiInvite(advice, aiSettings, today) ? <AdviceAiInvite headingId={TITLE_ID} /> : null}
          <p
            data-part="source"
            className="flex flex-wrap justify-between gap-x-2 gap-y-1 border-t border-border pt-2.5 text-caption text-text-subtle"
          >
            <AdviceSourceLabel source={advice.source} generatedAt={advice.generatedAt} today={today} />
            <span>Không thay lời khuyên của bác sĩ</span>
          </p>
        </Card>
      </AdviceInsightProvider>
    </section>
  );
}
