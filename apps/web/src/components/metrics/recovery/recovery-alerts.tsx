import { CircleAlert, TriangleAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { ALERT_DISCLAIMER, buildAlertCards, type AlertTone, type RecoveryAlert } from "./recovery-model";

const HEADING_ID = "canh-bao-tieu-de";

const TONES: Record<AlertTone, { icon: typeof TriangleAlert; card: string; iconClass: string }> = {
  warning: { icon: TriangleAlert, card: "border-danger bg-recovery-low-soft", iconClass: "text-danger" },
  notice: { icon: CircleAlert, card: "border-recovery-fair bg-recovery-fair-soft", iconClass: "text-recovery-fair" },
};

export interface RecoveryAlertsProps {
  alerts: ReadonlyArray<RecoveryAlert>;
  /** Ngày đang xem `YYYY-MM-DD`. */
  date: string;
  /** Hôm nay giờ Việt Nam, để chọn câu `Hôm nay có …` hay `Ngày 09/12 có …`. */
  today: string;
}

/**
 * Thẻ cảnh báo lệch nền (docs/design/metrics-recovery.md mục 2), đứng trên thẻ tóm tắt. Mỗi cảnh báo một
 * thẻ, một câu chung dưới thẻ cuối. Không bấm được, không nút tắt, không `role="alert"`. Không có cảnh báo
 * thì không dựng gì.
 */
export function RecoveryAlerts({ alerts, date, today }: RecoveryAlertsProps) {
  const cards = buildAlertCards(alerts, date, today);
  if (cards.length === 0) return null;
  return (
    <section data-slot="alerts" aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-2">
      <h2 id={HEADING_ID} className="sr-only">
        Cảnh báo lệch nền
      </h2>
      <div className="flex min-w-0 flex-col gap-3">
        {cards.map((card) => {
          const tone = TONES[card.tone];
          const Icon = tone.icon;
          return (
            <Card key={card.code} data-alert={card.code} className={cn("gap-2 border", tone.card)}>
              <div className="flex min-w-0 items-start gap-3">
                <Icon aria-hidden="true" className={cn("mt-px size-5 shrink-0", tone.iconClass)} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <h3 className="text-footnote font-semibold text-text">
                    <span className="sr-only">{card.levelWord} </span>
                    {card.title}
                  </h3>
                  <p aria-hidden="true" className="text-footnote text-text">
                    {card.description}
                  </p>
                  <p className="sr-only">{card.spokenDescription}</p>
                  {card.numbers ? (
                    <>
                      <p aria-hidden="true" className="mt-1 font-numeric text-caption text-text-muted tabular-nums">
                        {card.numbers.visible}
                      </p>
                      <p className="sr-only">{card.numbers.spoken}</p>
                    </>
                  ) : null}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      <p className="text-caption text-text-muted">{ALERT_DISCLAIMER}</p>
    </section>
  );
}
