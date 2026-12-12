import type { BaselineAlertHistory } from "@kinetiq/contracts";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { Card } from "@/components/ui/card";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { SectionHeader } from "@/components/ui/section-header";

const HEADING_ID = "lich-su-canh-bao-tieu-de";

export interface RecoveryAlertHistoryProps {
  /** Vắng ở phản hồi cũ của API: không dựng mục. */
  history: BaselineAlertHistory | undefined;
}

/**
 * Lịch sử cảnh báo lệch nền trong 90 ngày tới ngày đang xem, mới trước. Lời văn do API dựng theo mẫu đã
 * duyệt; giao diện chỉ hiện lại. Không có cảnh báo nào thì nói rõ.
 */
export function RecoveryAlertHistory({ history }: RecoveryAlertHistoryProps) {
  if (!history) return null;
  const span = `${formatDayMonth(history.from)}–${formatDayMonth(history.to)}`;
  return (
    <section data-slot="alert-history" aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-2">
      <SectionHeader level={2} title="Lịch sử cảnh báo 90 ngày" titleId={HEADING_ID} description={span} />
      {history.events.length === 0 ? (
        <Card>
          <p className="text-footnote text-text-muted">Không có cảnh báo lệch nền nào trong 90 ngày qua.</p>
        </Card>
      ) : (
        <ListGroup label="Lịch sử cảnh báo lệch nền">
          {history.events.map((event) => (
            <li key={`${event.date}-${event.code}`}>
              <ListRow title={event.title} description={event.message} value={formatDayMonth(event.date)} />
            </li>
          ))}
        </ListGroup>
      )}
      <p className="text-caption text-text-muted">{history.note}</p>
    </section>
  );
}
