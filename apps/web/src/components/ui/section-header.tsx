import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type SectionHeaderProps = Omit<ComponentProps<"div">, "title"> & {
  title: ReactNode;
  /** Mô tả ngắn dưới tiêu đề, ví dụ "So với nền 28 ngày". */
  description?: ReactNode;
  /** Hành động bên phải, thường là Link tô bằng `buttonVariants({ variant: "ghost", size: "sm" })`. */
  action?: ReactNode;
  /** Cấp tiêu đề. Mặc định `h2` (dưới tiêu đề màn `h1`). */
  level?: 2 | 3;
  /** `id` của tiêu đề, để `<section aria-labelledby>` trỏ vào. */
  titleId?: string;
};

/** Tiêu đề mục trong màn: `text-title-3`, mô tả `text-footnote`, hành động phụ bên phải. */
export function SectionHeader({
  title,
  description,
  action,
  level = 2,
  titleId,
  className,
  ...props
}: SectionHeaderProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex min-w-0 items-end justify-between gap-3", className)} {...props}>
      <div className="flex min-w-0 flex-col gap-0.5">
        <Heading id={titleId} className={cn("text-text", level === 2 ? "text-title-3" : "text-headline")}>
          {title}
        </Heading>
        {description ? <p className="text-footnote text-text-muted">{description}</p> : null}
      </div>
      {action ? <div className="-mr-2 shrink-0">{action}</div> : null}
    </div>
  );
}
