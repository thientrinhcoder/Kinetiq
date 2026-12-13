import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

/** Khung xương của thẻ Sẵn sàng tập (điểm, sáu thành phần). */
export function ReadinessSkeleton() {
  return (
    <LoadingState title="Đang tải Sẵn sàng tập…" className="flex flex-col gap-3">
      <Skeleton shape="block" className="h-96" />
    </LoadingState>
  );
}
