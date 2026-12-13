import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { focusRing } from "@/components/ui/interaction";

/** Liên kết quay lại ở đầu trang con, ví dụ `‹ Tôi`. Cao 44px, kéo sang trái 8px để chữ thẳng lề. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`-ml-2 inline-flex min-h-touch min-w-touch items-center gap-1 self-start rounded-sm px-2 text-body font-semibold text-text ${focusRing}`}
    >
      <ChevronLeft aria-hidden="true" className="size-5" />
      {children}
    </Link>
  );
}
