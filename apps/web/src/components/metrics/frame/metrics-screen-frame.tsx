import type { TrendRange } from "@kinetiq/contracts";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { screenHref } from "@/lib/metrics/screen-params";
import { MetricsDateStepper } from "./metrics-date-stepper";

export interface MetricsScreenFrameProps {
  /** Route của màn, ví dụ `/chi-so/giac-ngu`; dùng dựng liên kết đổi ngày. */
  pathname: string;
  /** Tên màn, là `h1`. */
  title: string;
  /** Id của `h1`, để `<section aria-labelledby>` trỏ vào. */
  headingId: string;
  /** Ngày đang xem `YYYY-MM-DD` (đã qua `resolveScreenParams`). */
  date: string;
  /** Hôm nay theo giờ Việt Nam, đọc ở server; thành phần client không tự đọc đồng hồ. */
  today: string;
  /** Khoảng xu hướng đang xem (đã qua `resolveScreenParams`). */
  range: TrendRange;
  /** Khối 3 trở đi: thẻ tóm tắt, mục Xu hướng, danh sách chi tiết hoặc trạng thái cấp màn. */
  children: ReactNode;
}

/**
 * Khung màn chi tiết của tab Chỉ số (docs/design/metrics-sleep.md mục 1.2): liên kết `‹ Chỉ số`, hàng `h1` +
 * bộ chọn ngày, rồi nội dung cách nhau `gap-3`. Khối đầu hiện ở mọi trạng thái để người dùng đổi ngày hoặc quay lại.
 */
export function MetricsScreenFrame({ pathname, title, headingId, date, today, range, children }: MetricsScreenFrameProps) {
  return (
    <section aria-labelledby={headingId} className="flex min-w-0 flex-col gap-3">
      <Link
        data-slot="back"
        href={screenHref("/chi-so", { date, today, range })}
        className="-ml-2 flex min-h-touch w-fit items-center gap-1 pr-2 text-body text-text-muted"
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
        Chỉ số
      </Link>
      <div data-slot="title" className="flex min-h-touch min-w-0 items-center gap-3">
        <h1 id={headingId} className="shrink-0 text-title-2">
          {title}
        </h1>
        <MetricsDateStepper pathname={pathname} date={date} today={today} range={range} />
      </div>
      {children}
    </section>
  );
}
