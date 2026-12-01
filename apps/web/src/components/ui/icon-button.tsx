"use client";

import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { focusRing, pressFeedback, type DemoState } from "./interaction";
import { Spinner } from "./spinner";

const iconButtonVariants = cva(
  [
    "relative inline-flex size-touch shrink-0 items-center justify-center rounded-full border border-transparent",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
    "disabled:cursor-not-allowed disabled:text-text-subtle",
    focusRing,
    pressFeedback,
    "disabled:active:scale-100",
  ],
  {
    variants: {
      variant: {
        // Biểu tượng text trên nền trang; khi nhấn nền surface-pressed 13,54:1
        ghost:
          "bg-transparent text-text active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
        // Nút tròn nổi có viền 3:1, dùng trên thẻ
        secondary:
          "border-border-strong bg-surface-raised text-text active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed disabled:border-border",
        primary:
          "bg-action text-on-action active:bg-text-muted data-[demo-state=pressed]:bg-text-muted disabled:bg-surface-raised disabled:border-border",
      },
    },
    defaultVariants: { variant: "ghost" },
  },
);

export type IconButtonProps = Omit<ComponentProps<"button">, "aria-label" | "children"> &
  VariantProps<typeof iconButtonVariants> & {
    /** Bắt buộc: tên đọc cho trình đọc màn hình, ví dụ "Đồng bộ ngay". */
    label: string;
    /** Biểu tượng lucide; tự được gắn `aria-hidden`. */
    icon: ReactNode;
    /** Đang xử lý: biểu tượng đổi thành vòng xoay, `aria-busy`, chặn bấm lặp. */
    loading?: boolean;
    demoState?: DemoState;
  };

/** Nút chỉ có biểu tượng, vùng chạm 44×44. Luôn có `aria-label` qua prop `label`. */
export function IconButton({
  className,
  variant,
  label,
  icon,
  loading = false,
  demoState,
  type = "button",
  onClick,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-demo-state={demoState}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={cn(iconButtonVariants({ variant }), className)}
      {...props}
    >
      <span aria-hidden="true" className="contents">
        {loading ? <Spinner /> : icon}
      </span>
    </button>
  );
}
