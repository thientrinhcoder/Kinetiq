import { Activity } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StateView, type StateLayout } from "./state-view";

export type LoadingStateProps = Omit<ComponentProps<"div">, "title"> & {
  /** Chữ hiện ra và được đọc, ví dụ "Đang tải dữ liệu hôm nay…". */
  title?: ReactNode;
  description?: ReactNode;
  layout?: Exclude<StateLayout, "banner">;
  /**
   * Khung xương mô phỏng bố cục thật (Skeleton). Có `children` thì chỉ hiện khung xương, còn
   * `title` chuyển thành chữ ẩn cho trình đọc màn hình.
   */
  children?: ReactNode;
  headingLevel?: 1 | 2 | 3;
};

/**
 * Đang tải: `role="status"`, `aria-busy="true"`. Khi giảm chuyển động, vòng và khung xương đứng
 * yên, chữ vẫn nói trạng thái.
 */
export function LoadingState({
  title = "Đang tải dữ liệu hôm nay…",
  description,
  layout = "section",
  children,
  headingLevel,
  className,
  ...props
}: LoadingStateProps) {
  if (children) {
    return (
      <div role="status" aria-busy="true" className={cn("min-w-0", className)} {...props}>
        <span className="sr-only">{title}</span>
        {children}
      </div>
    );
  }
  return (
    <StateView
      role="status"
      aria-busy="true"
      tone="brand"
      spinning
      icon={<Activity strokeWidth={1.75} />}
      title={title}
      description={description}
      layout={layout}
      headingLevel={headingLevel}
      className={className}
      {...props}
    />
  );
}
