"use client";

import { Check, Share, SquarePlus, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";

// Tấm trượt hướng dẫn cài lên màn hình chính, theo docs/design/add-to-home-screen-guide.md.
// Không dùng components/ui (luồng khác đang dựng); chỉ dùng token và lớp animate-* có sẵn.

const SWIPE_CLOSE_THRESHOLD = 96;

interface Step {
  readonly icon: LucideIcon;
  readonly title: string;
  readonly note?: string;
}

const STEPS: readonly Step[] = [
  {
    icon: Share,
    title: "Bấm nút Chia sẻ ở thanh công cụ Safari (hình vuông có mũi tên chỉ lên).",
    note: "Nếu không thấy, bấm nút ••• cạnh thanh địa chỉ rồi chọn Chia sẻ.",
  },
  {
    icon: SquarePlus,
    title: "Kéo xuống và chọn “Thêm vào MH chính” trong bảng chia sẻ.",
    note: "Nếu chưa thấy, bấm Sửa tác vụ ở cuối danh sách để thêm mục này.",
  },
  {
    icon: Check,
    title: "Bấm “Thêm” ở góc trên bên phải. Biểu tượng Kinetiq sẽ xuất hiện trên màn hình chính.",
  },
];

interface AddToHomeScreenSheetProps {
  readonly onClose: () => void;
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

export function AddToHomeScreenSheet({ onClose }: AddToHomeScreenSheetProps) {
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
        aria-describedby={descriptionId}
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
          aria-label="Đóng hướng dẫn cài đặt"
          onClick={onClose}
          className="absolute top-2 right-2 flex min-h-touch min-w-touch items-center justify-center rounded-full text-text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <X aria-hidden="true" className="size-6" />
        </button>

        <div className="flex items-center gap-3 pt-2 pr-12">
          {/* eslint-disable-next-line @next/next/no-img-element -- SVG tĩnh 56px, không cần next/image */}
          <img src="/icons/icon.svg" alt="" width={56} height={56} className="size-14 shrink-0 rounded-md" />
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="min-w-0 text-title-3 text-text focus:outline-none"
          >
            Cài Kinetiq lên màn hình chính
          </h2>
        </div>

        <p id={descriptionId} className="mt-3 text-body text-text-muted">
          Mở Kinetiq như một ứng dụng: toàn màn hình, mở nhanh từ màn hình chính, không có thanh địa
          chỉ.
        </p>

        <ol className="mt-4 flex flex-col gap-2">
          {STEPS.map(({ icon: Icon, title, note }, index) => (
            <li key={title} className="flex min-h-14 min-w-0 items-start gap-3 rounded-md bg-surface-raised p-3">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-pressed font-numeric text-footnote text-text"
              >
                {index + 1}
              </span>
              <Icon aria-hidden="true" className="size-6 shrink-0 text-text-muted" strokeWidth={1.75} />
              <div className="min-w-0">
                <p className="text-body text-text">{title}</p>
                {note ? <p className="mt-1 text-footnote text-text-muted">{note}</p> : null}
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-4 text-caption text-text-subtle">
          Từ lần sau, hãy mở Kinetiq bằng biểu tượng trên màn hình chính.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 h-13 w-full shrink-0 rounded-md bg-action text-headline text-on-action transition-transform duration-(--duration-instant) active:scale-(--press-scale) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
        >
          Đã hiểu
        </button>
      </div>
    </div>,
    document.body,
  );
}
