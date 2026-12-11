import { NotebookPen } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";

export const JOURNAL_HREF = "/nhat-ky";

/** Khối cuối màn Hôm nay: liên kết tô như nút chính, cao 48, rộng hết hàng. */
export function JournalButton({ className }: { className?: string }) {
  return (
    <div data-slot="journal" className={cn("min-w-0", className)}>
      <Link href={JOURNAL_HREF} className={cn(buttonVariants({ variant: "primary" }), "w-full")}>
        <NotebookPen aria-hidden="true" />
        Ghi nhật ký
      </Link>
    </div>
  );
}
