"use client";

import type { ReactNode } from "react";
import { BottomSheet } from "./bottom-sheet";
import { Button } from "./button";

export interface ConfirmSheetProps {
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** `danger` cho việc không hoàn lại được (xoá). Mặc định `primary`. */
  confirmVariant?: "primary" | "danger";
  cancelLabel: string;
  onConfirm: () => void;
  /** Gọi khi bấm nút huỷ, bấm ×, chạm nền mờ, nhấn `Esc` hoặc vuốt xuống. */
  onCancel: () => void;
  /** Đang xử lý xác nhận: nút xác nhận hiện vòng xoay, mọi đường đóng bị chặn. */
  busy?: boolean;
}

const noop = () => {};

/** Hộp xác nhận ngắn dạng tấm trượt, không có ô nhập. Nút xác nhận đứng trên nút huỷ. */
export function ConfirmSheet({
  title,
  description,
  confirmLabel,
  confirmVariant = "primary",
  cancelLabel,
  onConfirm,
  onCancel,
  busy = false,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      title={title}
      description={description}
      closeLabel={cancelLabel}
      onClose={busy ? noop : onCancel}
    >
      <div className="mt-5 flex flex-col gap-2">
        <Button variant={confirmVariant} loading={busy} onClick={onConfirm} className="w-full">
          {confirmLabel}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={onCancel} className="w-full">
          {cancelLabel}
        </Button>
      </div>
    </BottomSheet>
  );
}
