import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { focusRing, pressFeedback } from "@/components/ui/interaction";
import { IconButton } from "@/components/ui/icon-button";
import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { screenHref } from "@/lib/metrics/screen-params";
import { dateLabel, dateLabelShort, shiftDate, spokenDate } from "@/lib/today/today-date";
import { cn } from "@/lib/utils";

// Lớp của `IconButton` ghost (vùng chạm 44×44) áp cho liên kết, vì `‹` `›` là điều hướng thật (`push`).
const LINK_BUTTON = cn(
  "relative inline-flex size-touch shrink-0 items-center justify-center rounded-full bg-transparent text-text",
  "active:bg-surface-pressed [&_svg]:pointer-events-none [&_svg]:size-5",
  focusRing,
  pressFeedback,
);

export interface MetricsDateStepperProps {
  pathname: string;
  /** Ngày đang xem `YYYY-MM-DD`. */
  date: string;
  /** Hôm nay theo giờ Việt Nam, truyền từ server. */
  today: string;
  /** Khoảng xu hướng đang xem; đi theo khi đổi ngày. */
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  /** Nhãn ngày gọn (`T3, 01/12`) khi tiêu đề cạnh bên dài, để nhãn không xuống dòng ở 402. */
  compact?: boolean;
}

/**
 * Bộ chọn ngày rút gọn của màn Chỉ số (docs/design/metrics-sleep.md mục 1.2): nhãn không phải `h1`.
 * `›` tắt ở hôm nay nhưng vẫn giữ chỗ 44×44. Đổi ngày giữ `?khoang=`.
 */
export function MetricsDateStepper({ pathname, date, today, range, bucket, compact = false }: MetricsDateStepperProps) {
  const previous = shiftDate(date, -1);
  const next = shiftDate(date, 1);
  return (
    <div data-slot="date-stepper" className="flex min-w-0 flex-1 items-center justify-between">
      <Link
        href={screenHref(pathname, { date: previous, today, range, bucket })}
        aria-label={`Xem ngày trước, ${spokenDate(previous)}`}
        className={LINK_BUTTON}
      >
        <ChevronLeft aria-hidden="true" />
      </Link>
      <span className="min-w-0 flex-1 text-center text-footnote font-semibold text-text">
        {compact ? (
          <>
            <span aria-hidden="true" className="whitespace-nowrap">
              {dateLabelShort(date, today)}
            </span>
            <span className="sr-only">{dateLabel(date, today)}</span>
          </>
        ) : (
          dateLabel(date, today)
        )}
      </span>
      {date >= today ? (
        <IconButton variant="ghost" disabled label="Không có ngày sau hôm nay" icon={<ChevronRight />} />
      ) : (
        <Link
          href={screenHref(pathname, { date: next, today, range, bucket })}
          aria-label={`Xem ngày sau, ${spokenDate(next)}`}
          className={LINK_BUTTON}
        >
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
