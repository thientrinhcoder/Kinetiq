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
  /** Liên kết tới một ngày; mặc định là màn Hôm nay (`/?ngay=…`). Màn khác truyền đường dẫn của mình. */
  hrefFor?: (date: string) => string;
  /** Cấp tiêu đề của nhãn ngày; màn đã có `h1` riêng dùng `h2`. */
  heading?: "h1" | "h2";
}

/** Bộ chọn ngày `‹ Hôm nay, 11/12 ›`; mặc định là `h1` của màn. `›` tắt ở hôm nay nhưng vẫn giữ chỗ 44×44. */
export function DateStepper({ date, today, headingId, carry, hrefFor, heading: Heading = "h1" }: DateStepperProps) {
  const previous = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  const atToday = date >= today;
  const hrefOf = hrefFor ?? ((target: string) => dateHref(target, today, carry));
  return (
    <div data-slot="date-stepper" className="flex min-w-0 items-center justify-between">
      <Link
        href={hrefOf(previous)}
        aria-label={`Xem ngày trước, ${spokenDate(previous)}`}
        className={LINK_BUTTON}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <Heading id={headingId} className="min-w-0 flex-1 text-center text-headline text-text">
        {dateLabel(date, today)}
      </Heading>
      {atToday ? (
        <IconButton variant="ghost" disabled label="Không có ngày sau hôm nay" icon={<ChevronRight />} />
      ) : (
        <Link href={hrefOf(next)} aria-label={`Xem ngày sau, ${spokenDate(next)}`} className={LINK_BUTTON}>
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
