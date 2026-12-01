import { cva } from "class-variance-authority";
import { focusRing, pressFeedback } from "./interaction";

// Tách khỏi button.tsx ("use client") để thành phần máy chủ gọi được, ví dụ tô Link như nút.
/*
 * Vô hiệu không dùng opacity: nền `surface-raised`, chữ `text-subtle` (5,73:1), viền `border`.
 * Nhấn: thu 0,97 và đổi nền; tỉ lệ chữ trên nền khi nhấn ghi cạnh từng biến thể.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex min-w-touch shrink-0 items-center justify-center whitespace-nowrap border border-transparent font-semibold select-none",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
    "disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-raised disabled:text-text-subtle",
    "aria-busy:cursor-progress",
    focusRing,
    pressFeedback,
    "disabled:active:scale-100",
  ],
  {
    variants: {
      variant: {
        // on-action trên action 17,92:1; khi nhấn on-action trên text-muted 8,94:1
        primary:
          "bg-action text-on-action active:bg-text-muted data-[demo-state=pressed]:bg-text-muted",
        // text trên surface-raised 15,13:1; khi nhấn trên surface-pressed 13,54:1
        secondary:
          "border-border-strong bg-surface-raised text-text active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
        // text trên bg 17,92:1; khi nhấn trên surface-pressed 13,54:1
        ghost:
          "bg-transparent text-text active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed disabled:border-transparent disabled:bg-transparent",
        // danger trên recovery-low-soft 6,01:1; khi nhấn trên surface-pressed 5,31:1
        danger:
          "border-danger bg-recovery-low-soft text-danger active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
      },
      size: {
        // 48px cao: hành động chính của màn
        default: "h-12 gap-2 rounded-md px-5 text-body [&_svg:not([class*='size-'])]:size-5",
        // 44px cao: vẫn đủ vùng chạm, chữ nhỏ hơn cho hành động phụ trong thẻ
        sm: "h-touch gap-1.5 rounded-sm px-3.5 text-footnote font-semibold [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "default" },
  },
);
