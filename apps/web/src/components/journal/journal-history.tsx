import type { JournalDay, JournalItem } from "@kinetiq/contracts";
import { CircleMinus } from "lucide-react";
import { ErrorState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { journalDayHref, summarizeEntries, weekdayDateLabel } from "./journal-logic";

export type JournalHistoryState =
  { status: "loading" } | { status: "error" } | { status: "ready"; days: readonly JournalDay[] };

export interface JournalHistoryProps {
  state: JournalHistoryState;
  items: readonly JournalItem[];
  journalDate: string;
  /** Ngày đang mở trong form phía trên; dòng của ngày này mang `aria-current="page"`. */
  openDate: string;
  scenario?: string;
  onRetry: () => void;
}

/** "14 ngày gần nhất" cuối `/nhat-ky`, mới nhất trước; chạm một ngày mở form ngày đó. */
export function JournalHistory({ state, items, journalDate, openDate, scenario, onRetry }: JournalHistoryProps) {
  return (
    <section aria-labelledby="tieu-de-lich-su-nhat-ky" className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="tieu-de-lich-su-nhat-ky" className="text-title-3">
          14 ngày gần nhất
        </h2>
        <span className="text-footnote text-text-muted">Chạm để xem, sửa</span>
      </div>
      {state.status === "loading" ? (
        <div role="status" aria-busy="true" className="flex flex-col gap-px overflow-hidden rounded-lg">
          <span className="sr-only">Đang tải lịch sử nhật ký…</span>
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} shape="block" className="h-16 rounded-none" />
          ))}
        </div>
      ) : state.status === "error" ? (
        <ErrorState layout="section" headingLevel={3} title="Không tải được lịch sử nhật ký" onRetry={onRetry} />
      ) : (
        <ListGroup label="14 ngày gần nhất">
          {[...state.days]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((day) => {
              const label = weekdayDateLabel(day.date);
              const title = day.date === journalDate ? `${label} · Hôm nay` : label;
              const href = journalDayHref(day.date, { scenario });
              const current = day.date === openDate ? "page" : undefined;
              return (
                <li key={day.date}>
                  {day.status === "filled" ? (
                    <ListRow
                      href={href}
                      aria-current={current}
                      title={title}
                      description={day.entries.length > 0 ? summarizeEntries(items, day.entries) : "Không có mục nào"}
                      value={`${day.entries.length} mục`}
                    />
                  ) : (
                    <ListRow
                      href={href}
                      aria-current={current}
                      title={title}
                      trailing={
                        day.status === "skipped" ? (
                          <Badge tone="neutral" size="sm" icon={<CircleMinus />}>
                            Đã bỏ qua
                          </Badge>
                        ) : (
                          <span className="text-footnote text-text-subtle">Chưa ghi</span>
                        )
                      }
                    />
                  )}
                </li>
              );
            })}
        </ListGroup>
      )}
    </section>
  );
}
