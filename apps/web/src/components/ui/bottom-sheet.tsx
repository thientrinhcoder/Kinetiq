"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

// Khung tấm trượt đáy dùng chung (hướng dẫn cài lên màn hình chính, hộp xác nhận): `role="dialog"`,
// nền sau `inert`, focus vào tiêu đề khi mở và trả về khi đóng, `Esc` và vuốt xuống để đóng.

const SWIPE_CLOSE_THRESHOLD = 96;

export interface BottomSheetProps {
  title: ReactNode;
  /** Đoạn mô tả ngay dưới tiêu đề; được nối `aria-describedby`. */
  description?: ReactNode;
  /** Phần tử đứng trước tiêu đề, ví dụ biểu tượng ứng dụng. */
  titleLead?: ReactNode;
  /** `aria-label` của nút × ở góc trên bên phải. */
  closeLabel: string;
  /** Gọi khi bấm ×, chạm nền mờ, nhấn `Esc` hoặc vuốt xuống quá ngưỡng. */
  onClose: () => void;
  children?: ReactNode;
}

/** Gắn `inert` cho mọi phần tử con của body trừ tấm trượt; trả về hàm gỡ. */
function makeBackgroundInert(sheetRoot: HTMLElement): () => void {
  const touched: HTMLElement[] = [];
  for (const child of Array.from(document.body.children)) {
    if (child instanceof HTMLElement && !child.contains(sheetRoot) && !child.inert) {
      child.inert = true;
      touched.push(child);
    }
  }
  return () => {
    for (const element of touched) element.inert = false;
  };
}

export function BottomSheet({ title, description, titleLead, closeLabel, onClose, children }: BottomSheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [dragStartY, setDragStartY] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const restoreBackground = makeBackgroundInert(root);
    titleRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      restoreBackground();
      previouslyFocused?.focus();
    };
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    setDragStartY(event.clientY);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartY === null) return;
    setDragOffset(Math.max(0, event.clientY - dragStartY));
  };
  const handlePointerEnd = () => {
    if (dragStartY === null) return;
    setDragStartY(null);
    if (dragOffset > SWIPE_CLOSE_THRESHOLD) onClose();
    else setDragOffset(0);
  };

  return createPortal(
    <div ref={rootRef} className="fixed inset-0 z-50 flex items-end justify-center">
      <div aria-hidden="true" className="absolute inset-0 animate-fade-in bg-bg/70" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="relative flex max-h-[85dvh] w-full max-w-frame min-w-0 animate-sheet-up flex-col overflow-y-auto overscroll-contain rounded-t-xl border-t border-border bg-surface px-gutter pb-[calc(var(--safe-bottom)+16px)]"
        style={{
          transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
          transition: dragOffset > 0 ? "none" : undefined,
        }}
      >
        <div
          aria-hidden="true"
          className="flex h-6 shrink-0 cursor-grab touch-none items-start justify-center pt-2"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
        >
          <span className="h-[5px] w-9 rounded-full bg-border-strong" />
        </div>

        <button
          type="button"
          aria-label={closeLabel}
          onClick={onClose}
          className="absolute top-2 right-2 flex min-h-touch min-w-touch items-center justify-center rounded-full text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <X aria-hidden="true" className="size-6" />
        </button>

        <div className="flex items-center gap-3 pt-2 pr-12">
          {titleLead}
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="min-w-0 text-title-3 text-text focus:outline-none"
          >
            {title}
          </h2>
        </div>

        {description ? (
          <p id={descriptionId} className="mt-3 text-body text-text-muted">
            {description}
          </p>
        ) : null}

        {children}
      </div>
    </div>,
    document.body,
  );
}
