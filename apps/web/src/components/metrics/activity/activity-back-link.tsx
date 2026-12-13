import { ChevronLeft } from "lucide-react";
import Link from "next/link";

/** Liên kết `‹ Strain` về màn Strain của ngày chứa buổi tập; không có ngày thì về hôm nay. */
export function ActivityBackLink({ href }: { href: string }) {
  return (
    <Link data-slot="back" href={href} className="-ml-2 flex min-h-touch w-fit items-center gap-1 pr-2 text-body text-text-muted">
      <ChevronLeft aria-hidden="true" className="size-5" />
      Strain
    </Link>
  );
}
