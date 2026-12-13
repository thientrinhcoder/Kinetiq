import type { ReactNode } from "react";
import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

export { TodayError as MetricsScreenError } from "@/components/today/today-error";
export { TodaySessionExpired as MetricsScreenSessionExpired } from "@/components/today/today-session-expired";

export interface MetricsScreenLoadingProps {
  /** Tên màn; chữ ẩn đọc là `Đang tải <tên màn>…`. */
  title: string;
  /** Khung xương riêng của màn, đúng chiều cao từng khối; mặc định là khối tóm tắt và khối xu hướng. */
  children?: ReactNode;
}

/**
 * Trạng thái đang tải của phần dưới khối đầu (docs/design/metrics-sleep.md mục 1.6): khối đầu thật vẫn hiện
 * phía trên, phần này là khung xương. Dùng làm `fallback` của `Suspense` khoá theo ngày.
 */
export function MetricsScreenLoading({ title, children }: MetricsScreenLoadingProps) {
  return (
    <LoadingState title={`Đang tải ${title}…`} className="flex flex-col gap-3">
      {children ?? (
        <>
          <Skeleton shape="block" className="h-52" />
          <Skeleton shape="block" className="h-83" />
        </>
      )}
    </LoadingState>
  );
}
