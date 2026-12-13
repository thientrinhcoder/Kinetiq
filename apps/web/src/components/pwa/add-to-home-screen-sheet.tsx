"use client";

import { Check, Share, SquarePlus, type LucideIcon } from "lucide-react";
import { BottomSheet } from "@/components/ui/bottom-sheet";

// Tấm trượt hướng dẫn cài lên màn hình chính, theo docs/design/add-to-home-screen-guide.md.
// Khung tấm trượt (focus, inert, Esc, vuốt xuống) nằm ở components/ui/bottom-sheet.tsx.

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

export function AddToHomeScreenSheet({ onClose }: AddToHomeScreenSheetProps) {
  return (
    <BottomSheet
      title="Cài Kinetiq lên màn hình chính"
      description="Mở Kinetiq như một ứng dụng: toàn màn hình, mở nhanh từ màn hình chính, không có thanh địa chỉ."
      titleLead={
        // eslint-disable-next-line @next/next/no-img-element -- SVG tĩnh 56px, không cần next/image
        <img src="/icons/icon.svg" alt="" width={56} height={56} className="size-14 shrink-0 rounded-md" />
      }
      closeLabel="Đóng hướng dẫn cài đặt"
      onClose={onClose}
    >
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
    </BottomSheet>
  );
}
