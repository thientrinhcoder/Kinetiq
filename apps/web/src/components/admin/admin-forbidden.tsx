import { House, ShieldX } from "lucide-react";
import Link from "next/link";
import { StateHalo } from "@/components/states/state-halo";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES } from "./admin-messages";

const HEADINGS = { 1: "h1", 2: "h2", 3: "h3" } as const;

export type AdminForbiddenProps = {
  /** Mặc định `h1` vì thay toàn bộ nội dung /quan-tri; trang thử nhúng dưới mục `h2` nên hạ cấp. */
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/**
 * Thành viên (không phải Admin) mở /quan-tri. Không phải lỗi của người dùng nên không dùng
 * `role="alert"`; tiêu đề nói rõ lý do, nút chính đưa về Hôm nay.
 */
export function AdminForbidden({ headingLevel = 1, className }: AdminForbiddenProps) {
  const Heading = HEADINGS[headingLevel];
  return (
    <div className={cn("flex min-w-0 animate-fade-in flex-col items-center gap-4 px-2 py-12 text-center", className)}>
      <StateHalo icon={<ShieldX strokeWidth={1.75} />} tone="muted" />
      <div className="flex max-w-80 min-w-0 flex-col gap-1">
        <Heading className="text-title-3 text-text">{ADMIN_MESSAGES.forbiddenTitle}</Heading>
        <p className="text-footnote text-text-muted">{ADMIN_MESSAGES.forbiddenDescription}</p>
      </div>
      <Link href="/" className={cn(buttonVariants({ variant: "primary" }), "mt-1")}>
        <House aria-hidden="true" />
        {ADMIN_MESSAGES.backToToday}
      </Link>
    </div>
  );
}
