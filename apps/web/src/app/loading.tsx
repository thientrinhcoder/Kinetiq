import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

// Khung xương của màn Hôm nay khi mở lần đầu hoặc đổi ngày (docs/design/today-screen.md mục 4.1).
// Giữ đúng chiều cao thật của từng khối để màn không nhảy khi dữ liệu về.
export default function TodayLoading() {
  return (
    <LoadingState title="Đang tải dữ liệu hôm nay…" className="flex flex-col gap-3">
      <div className="flex h-11 items-center justify-center">
        <Skeleton shape="title" className="w-36" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="w-32" />
        <Skeleton className="h-11 w-44 rounded-sm" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((column) => (
          <div key={column} className="flex flex-col items-center gap-2">
            <Skeleton shape="circle" className="size-26" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
      <Skeleton shape="block" className="h-40" />
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map((tile) => (
          <Skeleton key={tile} shape="block" className="h-24" />
        ))}
      </div>
      <Skeleton shape="block" className="h-28" />
    </LoadingState>
  );
}
