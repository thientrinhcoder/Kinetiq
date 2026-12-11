import type { TodayResponse } from "@kinetiq/contracts";
import {
  BatteryCharging,
  BedDouble,
  CalendarClock,
  CircleAlert,
  CircleSlash,
  Dumbbell,
  TriangleAlert,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { dayProgress } from "@/components/score/score-state";
import { roundScore } from "@/components/score/score-bands";
import { Badge, RecoveryBadge, getRecoveryLevel } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { formatNumber, formatRange } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buildAlertBlock, type AlertBlock } from "./recommendation-alert";

/*
 * Thẻ khuyến nghị của màn Hôm nay, chỉ trình bày từ `TodayResponse`.
 * Giải phẫu, trạng thái và lời cho trình đọc màn hình: docs/design/today-screen.md mục 3 và 7.
 */

type RecommendationItem = TodayResponse["recommendation"]["items"][number];

const TITLE_ID = "khuyen-nghi-tieu-de";

const ITEM_PRESENTATION: Record<RecommendationItem["kind"], { icon: LucideIcon; spoken: string }> = {
  training: { icon: Dumbbell, spoken: "Tập luyện:" },
  recovery: { icon: BatteryCharging, spoken: "Hồi phục:" },
  sleep: { icon: BedDouble, spoken: "Giấc ngủ:" },
  nutrition: { icon: Utensils, spoken: "Dinh dưỡng:" },
};

const ALERT_PRESENTATION: Record<AlertBlock["level"], { icon: LucideIcon; classes: string; iconClasses: string }> = {
  warning: { icon: TriangleAlert, classes: "border-danger bg-recovery-low-soft", iconClasses: "text-danger" },
  notice: { icon: CircleAlert, classes: "border-recovery-fair bg-recovery-fair-soft", iconClasses: "text-recovery-fair" },
};

const LEARNING_DESCRIPTION = (remaining: number, required: number) =>
  `Kinetiq cần ${required} đêm có HRV để biết nền của bạn, còn ${remaining} đêm nữa. Trong lúc chờ, cứ tập và ngủ như thường.`;
const MISSING_RECOVERY_DESCRIPTION =
  "Đêm qua thiếu HRV nên chưa tính được Hồi phục. Đeo đồng hồ khi ngủ để có gợi ý sáng mai.";

export interface RecommendationCardProps {
  data: Pick<TodayResponse, "scores" | "calibration" | "recommendation">;
  /** Nhãn `h2` theo ngày đang xem: `Khuyến nghị hôm qua`, `Khuyến nghị ngày 09/12`. */
  heading?: string;
  className?: string;
}

function RecommendationBadge({ data }: Pick<RecommendationCardProps, "data">) {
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

function AlertNotice({ block }: { block: AlertBlock }) {
  const { icon: Icon, classes, iconClasses } = ALERT_PRESENTATION[block.level];
  // Không dùng role="alert": đây là nội dung lúc mở màn, không phải sự kiện vừa xảy ra.
  return (
    <div data-part="alert" data-level={block.level} className={cn("flex items-start gap-3 rounded-md border px-3.5 py-3", classes)}>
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

function TargetStrain({ target }: { target: NonNullable<TodayResponse["recommendation"]["targetStrain"]> }) {
  const capped = target.min === null;
  const visible = capped
    ? `Strain tối đa ${formatNumber(target.max, { fractionDigits: 1 })}`
    : `Strain mục tiêu ${formatRange(target.min, target.max, undefined, { fractionDigits: 1 })}`;
  const spoken = capped
    ? `Strain tối đa ${formatNumber(target.max, { fractionDigits: 1 })}.`
    : `Strain mục tiêu từ ${formatNumber(target.min, { fractionDigits: 1 })} đến ${formatNumber(target.max, { fractionDigits: 1 })}.`;
  return (
    <p className="font-numeric text-footnote text-strain tabular-nums">
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{spoken}</span>
    </p>
  );
}

export function RecommendationCard({ data, heading = "Khuyến nghị hôm nay", className }: RecommendationCardProps) {
  const { recommendation, calibration } = data;
  const alert = buildAlertBlock(recommendation.facts.alerts);
  const insufficient = recommendation.status === "insufficient_data";
  const days = dayProgress(calibration);
  const description = !insufficient
    ? null
    : calibration.stage === "learning"
      ? LEARNING_DESCRIPTION(Math.max(0, days.required - days.collected), days.required)
      : MISSING_RECOVERY_DESCRIPTION;
  // Dòng Strain mục tiêu chỉ nằm dưới dòng tập luyện đầu tiên.
  const trainingIndex = recommendation.items.findIndex((item) => item.kind === "training");

  return (
    <section data-slot="recommendation" aria-labelledby={TITLE_ID} className={cn("min-w-0", className)}>
      <Card>
        {alert ? <AlertNotice block={alert} /> : null}
        <CardHeader data-part="header" className="items-center">
          <h2 id={TITLE_ID} className="min-w-0 text-footnote font-semibold text-text-muted">
            {heading}
          </h2>
          <RecommendationBadge data={data} />
        </CardHeader>
        <p data-part="headline" className="text-headline text-text">
          {recommendation.headline}
        </p>
        {description ? <p className="text-footnote text-text-muted">{description}</p> : null}
        {recommendation.items.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {recommendation.items.map((item, index) => {
              const { icon: Icon, spoken } = ITEM_PRESENTATION[item.kind];
              return (
                <li key={`${item.kind}-${index}`} data-part="item" data-kind={item.kind} className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-raised text-text-muted"
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="text-body text-text">
                      <span className="sr-only">{spoken} </span>
                      {item.text}
                    </p>
                    {index === trainingIndex && recommendation.targetStrain ? (
                      <TargetStrain target={recommendation.targetStrain} />
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </Card>
    </section>
  );
}
