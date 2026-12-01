import { CloudOff } from "lucide-react";
import type { ReactNode } from "react";
import { formatDate, formatTime, type DateInput } from "@/lib/format";
import { StateView, type StateViewProps } from "./state-view";

export type OfflineStateProps = Partial<Pick<StateViewProps, "title" | "description" | "icon">> &
  Omit<StateViewProps, "title" | "description" | "icon" | "tone" | "spinning"> & {
    /** Thời điểm dữ liệu đã lưu trên máy; có thì mô tả nói rõ "đã lưu lúc 22:45, 14/11/2026". */
    savedAt?: DateInput | null;
    action?: ReactNode;
  };

/** Mô tả mặc định theo việc có dữ liệu đã lưu hay chưa. */
export function describeOffline(savedAt: DateInput | null | undefined): string {
  if (savedAt === null || savedAt === undefined) {
    return "Máy này chưa lưu dữ liệu nào. Kết nối mạng để tải dữ liệu của bạn.";
  }
  return `Đang xem dữ liệu đã lưu lúc ${formatTime(savedAt)}, ${formatDate(savedAt)}. Kinetiq tự cập nhật khi có mạng trở lại.`;
}

/**
 * Mất mạng. Thường dùng `layout="banner"` phía trên dữ liệu đã lưu; dùng `section`/`page` khi không
 * có gì để hiện. `role="status"` vì đây là thông tin, không phải lỗi người dùng phải xử lý ngay.
 */
export function OfflineState({
  title = "Bạn đang ngoại tuyến",
  savedAt,
  description,
  icon = <CloudOff strokeWidth={1.75} />,
  ...props
}: OfflineStateProps) {
  return (
    <StateView
      role="status"
      tone="muted"
      title={title}
      description={description ?? describeOffline(savedAt)}
      icon={icon}
      {...props}
    />
  );
}
