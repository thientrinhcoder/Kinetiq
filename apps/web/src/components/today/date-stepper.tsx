import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { focusRing, pressFeedback } from "@/components/ui/interaction";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { dateHref, dateLabel, shiftDate, spokenDate } from "@/lib/today/today-date";

// Lớp của `IconButton` ghost (vùng chạm 44×44) áp cho liên kết, vì `‹` là điều hướng thật.
const LINK_BUTTON = cn(
  "relative inline-flex size-touch shrink-0 items-center justify-center rounded-full bg-transparent text-text",
  "active:bg-surface-pressed [&_svg]:pointer-events-none [&_svg]:size-5",
  focusRing,
  pressFeedback,
);

export interface DateStepperProps {
  /** Ngày đang xem `YYYY-MM-DD`. */
  date: string;
  /** Hôm nay theo giờ Việt Nam. */
  today: string;
  /** Id của `h1`, để vùng bao `aria-labelledby` trỏ vào. */
  headingId: string;
  /** Tham số cần giữ khi đổi ngày, ví dụ `{ "kich-ban": "alert" }` ở chế độ dữ liệu mẫu. */
  carry?: Record<string, string>;
}

/** Bộ chọn ngày `‹ Hôm nay, 11/12 ›`; `h1` của màn. `›` tắt ở hôm nay nhưng vẫn giữ chỗ 44×44. */
export function DateStepper({ date, today, headingId, carry }: DateStepperProps) {
  const previous = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  const atToday = date >= today;
  return (
    <div data-slot="date-stepper" className="flex min-w-0 items-center justify-between">
      <Link
        href={dateHref(previous, today, carry)}
        aria-label={`Xem ngày trước, ${spokenDate(previous)}`}
        className={LINK_BUTTON}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <h1 id={headingId} className="min-w-0 flex-1 text-center text-headline text-text">
        {dateLabel(date, today)}
      </h1>
      {atToday ? (
        <IconButton variant="ghost" disabled label="Không có ngày sau hôm nay" icon={<ChevronRight />} />
      ) : (
        <Link href={dateHref(next, today, carry)} aria-label={`Xem ngày sau, ${spokenDate(next)}`} className={LINK_BUTTON}>
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
