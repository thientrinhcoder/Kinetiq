import { MoonStar } from "lucide-react";
import type { ReactNode } from "react";
import { StateView, type StateViewProps } from "./state-view";

export type EmptyStateProps = Partial<Pick<StateViewProps, "title" | "description" | "icon">> &
  Omit<StateViewProps, "title" | "description" | "icon" | "tone" | "spinning"> & {
    action?: ReactNode;
  };

/**
 * Không có dữ liệu (chưa đồng bộ, chưa đeo đồng hồ, chưa ghi nhật ký). Không phải lỗi, nên dùng
 * `role="status"` để trình đọc màn hình đọc nhẹ nhàng, không ngắt lời.
 */
export function EmptyState({
  title = "Chưa có dữ liệu đêm qua",
  description = "Đồng hồ Garmin chưa gửi giấc ngủ đêm qua. Đeo đồng hồ khi ngủ và mở Garmin Connect để đồng bộ.",
  icon = <MoonStar strokeWidth={1.75} />,
  ...props
}: EmptyStateProps) {
  return <StateView role="status" tone="muted" title={title} description={description} icon={icon} {...props} />;
}
