"use client";

import type { VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "./button-variants";
import type { DemoState } from "./interaction";
import { Spinner } from "./spinner";

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Đang xử lý: hiện vòng xoay, đặt `aria-busy`, chặn bấm lặp nhưng giữ focus. */
    loading?: boolean;
    /** Chữ thay thế khi đang xử lý, ví dụ "Đang đồng bộ…". Mặc định giữ nguyên chữ nút. */
    loadingText?: ReactNode;
    /** Biểu tượng đứng trước chữ (lucide, tự đặt cỡ). */
    icon?: ReactNode;
    /** Chỉ dùng ở trang trưng bày để vẽ tĩnh trạng thái nhấn hoặc focus. */
    demoState?: DemoState;
  };

export function Button({
  className,
  variant,
  size,
  loading = false,
  loadingText,
  icon,
  demoState,
  type = "button",
  disabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      data-demo-state={demoState}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading ? <Spinner className={size === "sm" ? "size-4" : undefined} /> : icon}
      {loading && loadingText ? loadingText : children}
    </button>
  );
}
