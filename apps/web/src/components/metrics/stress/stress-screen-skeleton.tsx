import { MetricsScreenLoading } from "@/components/metrics/frame";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương các khối dưới bộ chọn ngày, đúng chiều cao thiết kế: 480, 321, 380, 272. */
export function StressScreenSkeleton() {
  return (
    <MetricsScreenLoading title="Stress và năng lượng">
      <Skeleton shape="block" className="h-120" />
      <Skeleton shape="block" className="h-80" />
      <Skeleton shape="block" className="h-95" />
      <Skeleton shape="block" className="h-68" />
    </MetricsScreenLoading>
  );
}
