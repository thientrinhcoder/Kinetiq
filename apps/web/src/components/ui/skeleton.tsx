import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/*
 * Khung xương chỉ trang trí (`aria-hidden`). Vùng chứa phải có `aria-busy` và chữ cho trình đọc
 * màn hình, ví dụ bọc trong LoadingState. Giảm chuyển động: `animate-skeleton` tắt, còn khối tĩnh.
 */
const skeletonVariants = cva("block shrink-0 animate-skeleton bg-surface-raised", {
  variants: {
    shape: {
      // Một dòng chữ body: cao 16px trong dòng 24px
      text: "h-4 w-full rounded-xs",
      // Tiêu đề: cao 20px
      title: "h-5 w-3/5 rounded-xs",
      // Con số chỉ số
      metric: "h-9 w-20 rounded-sm",
      // Ảnh đại diện, vòng điểm
      circle: "aspect-square rounded-full",
      // Khối thẻ
      block: "h-24 w-full rounded-lg",
    },
  },
  defaultVariants: { shape: "text" },
});

export type SkeletonProps = ComponentProps<"span"> & VariantProps<typeof skeletonVariants>;

export function Skeleton({ className, shape, ...props }: SkeletonProps) {
  return <span aria-hidden="true" className={cn(skeletonVariants({ shape }), className)} {...props} />;
}

/** Nhiều dòng chữ giả, dòng cuối ngắn hơn cho giống đoạn văn thật. */
export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("flex w-full flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton key={index} className={index === lines - 1 && lines > 1 ? "w-2/3" : undefined} />
      ))}
    </span>
  );
}
