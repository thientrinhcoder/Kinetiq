import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương bốn khối của trang Căng thẳng (tóm tắt, đường trong ngày, thời gian theo mức, số Garmin). */
export function StressSkeleton() {
  return (
    <LoadingState title="Đang tải căng thẳng…" className="flex flex-col gap-3">
      <Skeleton shape="block" className="h-40" />
      <Skeleton shape="block" className="h-60" />
      <Skeleton shape="block" className="h-64" />
      <Skeleton shape="block" className="h-32" />
    </LoadingState>
  );
}
