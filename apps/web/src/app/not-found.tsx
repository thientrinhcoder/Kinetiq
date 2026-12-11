import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Không tìm thấy trang", robots: { index: false } };

// Trang chung cho mọi đường dẫn không tồn tại, kể cả `notFound()` từ màn giải thích điểm khi ngày hoặc
// loại điểm sai dạng.
export default function NotFound() {
  return (
    <section
      aria-labelledby="tieu-de-khong-tim-thay"
      className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-surface-raised text-text-muted"
      >
        <SearchX className="size-8" strokeWidth={1.75} />
      </span>
      <h1 id="tieu-de-khong-tim-thay" className="text-title-2">
        Không tìm thấy trang
      </h1>
      <p className="max-w-80 text-body text-text-muted">
        Đường dẫn này không có trong Kinetiq. Có thể ngày hoặc loại điểm bị gõ sai.
      </p>
      <Link href="/" className={cn(buttonVariants({ variant: "primary" }), "mt-1")}>
        Về trang Hôm nay
      </Link>
    </section>
  );
}
