import { MetricsScreenLoading } from "@/components/metrics/frame";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương màn Strain đúng chiều cao từng khối (docs/design/metrics-strain.md mục 1.7, hàng Đang tải). */
export function StrainScreenSkeleton() {
  return (
    <MetricsScreenLoading title="Strain">
      <div className="flex min-w-0 flex-col gap-3">
        <Skeleton shape="block" className="h-53" />
        <Skeleton shape="block" className="h-33" />
        <Skeleton shape="block" className="h-85" />
        <Skeleton shape="block" className="h-75" />
        <Skeleton shape="block" className="h-50" />
      </div>
    </MetricsScreenLoading>
  );
}
