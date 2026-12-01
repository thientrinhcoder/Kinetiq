import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { focusRing, pressFeedback } from "./interaction";

export const cardVariants = cva("flex min-w-0 flex-col gap-3 rounded-lg p-4 text-text", {
  variants: {
    variant: {
      // Thẻ thường trên nền trang
      default: "bg-surface",
      // Thẻ lồng trong thẻ hoặc khối cần nổi lên
      raised: "bg-surface-raised",
      // Thẻ có viền, dùng khi đặt cạnh khối cùng màu nền
      outline: "border border-border bg-bg",
    },
    /**
     * Cả thẻ bấm được (bọc Link hoặc button). Nhấn: nền surface-pressed (text 13,54:1).
     * Dùng `cardVariants({ interactive: true })` lên chính phần tử Link/button.
     */
    interactive: {
      true: [
        "text-left",
        focusRing,
        pressFeedback,
        "active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
        // Vô hiệu: chữ text-subtle trên surface 6,29:1, không thu khi nhấn
        "disabled:cursor-not-allowed disabled:text-text-subtle disabled:active:scale-100 disabled:active:bg-surface aria-disabled:pointer-events-none aria-disabled:text-text-subtle",
      ],
      false: "",
    },
  },
  defaultVariants: { variant: "default", interactive: false },
});

export type CardProps = ComponentProps<"div"> & Omit<VariantProps<typeof cardVariants>, "interactive">;

/** Khối nội dung bo `rounded-lg`, đệm 16px, khoảng cách con 12px. */
export function Card({ className, variant, ...props }: CardProps) {
  return <div className={cn(cardVariants({ variant }), className)} {...props} />;
}

/** Hàng đầu thẻ: tiêu đề bên trái, phần phụ (huy hiệu, nút nhỏ) bên phải. */
export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex min-w-0 items-start justify-between gap-3", className)} {...props} />;
}

type CardTitleProps = ComponentProps<"h3"> & { as?: "h2" | "h3" | "h4" | "p" };

/** Tiêu đề thẻ `text-headline`. Mặc định `h3` vì thẻ nằm dưới tiêu đề mục `h2`. */
export function CardTitle({ as: Tag = "h3", className, ...props }: CardTitleProps) {
  return <Tag className={cn("min-w-0 text-headline text-text", className)} {...props} />;
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-footnote text-text-muted", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("min-w-0", className)} {...props} />;
}

/** Hàng cuối thẻ: mốc thời gian bên trái, hành động bên phải. */
export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("flex min-w-0 flex-wrap items-center justify-between gap-2 text-caption text-text-subtle", className)}
      {...props}
    />
  );
}
