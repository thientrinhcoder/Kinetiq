import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityBackLink } from "./activity-back-link";

/** Khung xương chi tiết hoạt động (docs/design/metrics-strain.md mục 2.7): tiêu đề, thẻ 266, vùng nhịp tim, khối 120. */
export function ActivityScreenSkeleton() {
  return (
    <section aria-label="Chi tiết buổi tập" className="flex min-w-0 flex-col gap-3">
      <ActivityBackLink href="/chi-so/strain" />
      <LoadingState title="Đang tải buổi tập…" className="flex flex-col gap-3">
        <Skeleton shape="block" className="h-13" />
        <Skeleton shape="block" className="h-66.5" />
        <Skeleton shape="block" className="h-85" />
        <Skeleton shape="block" className="h-30" />
      </LoadingState>
    </section>
  );
}
