"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { StateView, type StateViewProps } from "./state-view";

export type ErrorStateProps = Partial<Pick<StateViewProps, "title" | "description" | "icon">> &
  Omit<StateViewProps, "title" | "description" | "icon" | "tone" | "spinning" | "action"> & {
    /** Có thì hiện nút "Thử lại". */
    onRetry?: () => void;
    /** Đang thử lại: nút chuyển sang "Đang thử lại…" và chặn bấm lặp. */
    retrying?: boolean;
    retryLabel?: string;
    /** Hành động khác thay cho hoặc bên cạnh nút thử lại. */
    action?: ReactNode;
  };

/** Lỗi tải hoặc lưu: `role="alert"` để được đọc ngay. Luôn nói việc người dùng làm được tiếp. */
export function ErrorState({
  title = "Không tải được dữ liệu",
  description = "Máy chủ Kinetiq chưa phản hồi. Dữ liệu của bạn vẫn an toàn, hãy thử lại sau ít phút.",
  icon = <TriangleAlert strokeWidth={1.75} />,
  onRetry,
  retrying = false,
  retryLabel = "Thử lại",
  action,
  layout,
  ...props
}: ErrorStateProps) {
  const retry = onRetry ? (
    <Button
      variant="secondary"
      size="sm"
      icon={<RefreshCw />}
      loading={retrying}
      loadingText="Đang thử lại…"
      onClick={onRetry}
    >
      {retryLabel}
    </Button>
  ) : null;

  return (
    <StateView
      role="alert"
      tone="danger"
      title={title}
      description={description}
      icon={icon}
      layout={layout}
      action={
        retry || action ? (
          <>
            {retry}
            {action}
          </>
        ) : undefined
      }
      {...props}
    />
  );
}
