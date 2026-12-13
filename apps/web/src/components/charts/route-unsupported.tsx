import { MapPinOff } from "lucide-react";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/*
 * Ô thay bản đồ trên chi tiết hoạt động (docs/design/charts.md §8, chốt PO #89): hệ thống không tải tệp FIT,
 * không lưu toạ độ, `route` luôn `unsupported`. Không bấm được, không ảnh bản đồ, không gọi dịch vụ bản đồ.
 * Trình đọc màn hình đọc theo thứ tự chữ.
 */
export function RouteUnsupported({ className }: { className?: string }) {
  return (
    <div
      data-chart="route-unsupported"
      data-state="unsupported"
      className={cn(cardVariants({ variant: "raised" }), "h-30 items-center justify-center gap-1 text-center", className)}
    >
      <MapPinOff aria-hidden="true" strokeWidth={1.75} className="size-6 text-text-subtle" />
      <p className="text-headline text-text">Chưa hỗ trợ bản đồ</p>
      <p className="text-footnote text-text-muted">Kinetiq không tải và không lưu toạ độ GPS của buổi tập.</p>
    </div>
  );
}
