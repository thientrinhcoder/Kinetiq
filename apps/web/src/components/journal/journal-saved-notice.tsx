"use client";

import { CircleCheck, X } from "lucide-react";
import { useEffect } from "react";
import { IconButton } from "@/components/ui/icon-button";

/** Thông báo tự ẩn sau 6 giây. */
const AUTO_HIDE_MS = 6000;

/** Khối thông báo "Đã lưu…" dùng chung cho trang (`floating` tắt) và sau khi lưu từ tấm (nổi trên thanh đáy). */
export function JournalSavedNotice({
  message,
  onDismiss,
  floating = false,
}: {
  message: string;
  onDismiss: () => void;
  floating?: boolean;
}) {
  useEffect(() => {
    if (!floating) return;
    const timer = setTimeout(onDismiss, AUTO_HIDE_MS);
    return () => clearTimeout(timer);
  }, [floating, message, onDismiss]);

  const box = (
    <div role="status" className="flex animate-fade-in items-start gap-2 rounded-md bg-surface-raised py-1 pr-1 pl-3">
      <CircleCheck aria-hidden="true" className="my-3 size-5 shrink-0 text-success" />
      <p className="my-3 min-w-0 flex-1 text-footnote text-text">{message}</p>
      <IconButton label="Đóng thông báo" icon={<X />} onClick={onDismiss} />
    </div>
  );
  if (!floating) return box;
  return (
    <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-total)+12px)] z-30 mx-auto max-w-frame px-gutter">
      {box}
    </div>
  );
}
