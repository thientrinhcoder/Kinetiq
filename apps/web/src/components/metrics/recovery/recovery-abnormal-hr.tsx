import type { RecoveryScreenResponse } from "@kinetiq/contracts";
import { Card } from "@/components/ui/card";
import { formatNumber, formatTime } from "@/lib/format";

const HEADING_ID = "nhip-tim-cao-tieu-de";

export interface RecoveryAbnormalHrProps {
  abnormalHr: RecoveryScreenResponse["abnormalHr"];
}

/** Câu mô tả theo ngưỡng Garmin; chưa đặt ngưỡng thì nói thẳng, không bịa số. */
function describeThreshold(thresholdBpm: number | null, hasEvents: boolean): string {
  if (thresholdBpm !== null) return `Garmin ghi lại khi nhịp tim lúc nghỉ vượt ${formatNumber(thresholdBpm)} nhịp/phút.`;
  return hasEvents ? "Garmin ghi lại các lần nhịp tim lúc nghỉ cao bất thường." : "Chưa đặt ngưỡng nhịp tim cao trên Garmin.";
}

/**
 * Nhịp tim cao bất thường (docs/design/metrics-recovery.md mục 5): chỉ là số đo Garmin ghi lại, sắp theo giờ;
 * không lời khuyên. Không có lần nào thì nói rõ, không để danh sách trống.
 */
export function RecoveryAbnormalHr({ abnormalHr }: RecoveryAbnormalHrProps) {
  const events = [...abnormalHr.events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return (
    <Card data-slot="abnormal-hr" role="group" aria-labelledby={HEADING_ID}>
      <h3 id={HEADING_ID} className="text-headline text-text">
        Nhịp tim cao bất thường
      </h3>
      <p className="text-footnote text-text-muted">{describeThreshold(abnormalHr.thresholdBpm, events.length > 0)}</p>
      {events.length > 0 ? (
        <ul className="flex min-w-0 flex-col">
          {events.map((event) => (
            <li key={event.at} className="flex min-h-6 items-center font-numeric text-footnote text-text tabular-nums">
              {`${formatTime(new Date(event.at))} · ${formatNumber(event.bpm)} nhịp/phút`}
            </li>
          ))}
        </ul>
      ) : abnormalHr.thresholdBpm !== null ? (
        <p className="text-footnote text-text-subtle">Không có lần nào trong ngày này.</p>
      ) : null}
    </Card>
  );
}
