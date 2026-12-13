import { MetricsScreenLoading } from "@/components/metrics/frame";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương màn Giấc ngủ đúng chiều cao từng khối (docs/design/metrics-sleep.md mục 3, hàng Đang tải). */
export function SleepScreenSkeleton() {
  return (
    <MetricsScreenLoading title="Giấc ngủ">
      <div className="flex min-w-0 flex-col gap-3">
        <Skeleton shape="block" className="h-53" />
        <Skeleton shape="block" className="h-85" />
        <Skeleton shape="block" className="h-30" />
        <Skeleton shape="block" className="h-24" />
        <Skeleton shape="block" className="h-60" />
      </div>
    </MetricsScreenLoading>
  );
}
