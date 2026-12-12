import { LoadingState } from "@/components/states/loading-state";
import { TodayBlocksSkeleton } from "@/components/today/today-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

// Khung xương của màn Hôm nay khi mở lần đầu, lúc chưa biết ngày (docs/design/today-screen.md mục 4.1).
// Đổi ngày trên màn dùng ranh giới Suspense theo ngày trong page.tsx.
export default function TodayLoading() {
  return (
    <LoadingState title="Đang tải dữ liệu hôm nay…" className="flex flex-col gap-3">
      <div className="flex h-11 items-center justify-center">
        <Skeleton shape="title" className="w-36" />
      </div>
      <TodayBlocksSkeleton />
    </LoadingState>
  );
}
