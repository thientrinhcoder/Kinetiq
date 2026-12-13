import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương bốn khối của trang Tập luyện (trạng thái, tải tập, VO2 max, HRV Status). */
export function TrainingSkeleton() {
  return (
    <LoadingState title="Đang tải trạng thái tập luyện…" className="flex flex-col gap-3">
      <Skeleton shape="block" className="h-44" />
      <Skeleton shape="block" className="h-96" />
      <Skeleton shape="block" className="h-32" />
      <Skeleton shape="block" className="h-28" />
    </LoadingState>
  );
}
