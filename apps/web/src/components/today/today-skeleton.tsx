import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Khung xương các khối dưới bộ chọn ngày (docs/design/today-screen.md mục 4.1): hàng đồng bộ, bốn vòng (số, tên vòng, nhãn dải),
 * thẻ khuyến nghị, thẻ Năng lượng (Kinetiq), lưới chỉ số hai cột chín ô (ô thứ bảy trải hai cột), hoạt động. Mỗi khối giữ chiều cao thật để màn không nhảy khi dữ liệu về.
 */
export function TodayBlocksSkeleton() {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="w-32" />
        <Skeleton className="h-11 w-44 rounded-sm" />
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((column) => (
          <div key={column} className="flex flex-col items-center gap-2">
            <Skeleton shape="circle" className="size-20" />
            <Skeleton className="h-4 w-14" />
            <Skeleton className="h-4 w-10" />
          </div>
        ))}
      </div>
      <Skeleton shape="block" className="h-40" />
      <Skeleton shape="block" className="h-42" />
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((tile) => (
          <Skeleton key={tile} shape="block" className={tile === 6 ? "col-span-2 h-24" : "h-24"} />
        ))}
      </div>
      <Skeleton shape="block" className="h-28" />
    </>
  );
}

/** Đổi ngày: bộ chọn ngày thật vẫn hiện phía trên, chỉ phần dữ liệu là khung xương. */
export function TodayDayLoading({ date, today }: { date: string; today: string }) {
  const title =
    date === today ? "Đang tải dữ liệu hôm nay…" : `Đang tải dữ liệu ngày ${date.slice(8, 10)}/${date.slice(5, 7)}…`;
  return (
    <LoadingState title={title} className="flex flex-col gap-3">
      <TodayBlocksSkeleton />
    </LoadingState>
  );
}
