import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES } from "./admin-messages";

const HEADINGS = { 1: "h1", 2: "h2", 3: "h3" } as const;

export type AdminPageLayoutProps = {
  /** Thường là `<CreateMemberForm />`. */
  createMember: ReactNode;
  /** Thường là `<MemberList />`. */
  memberList: ReactNode;
  /** Mặc định `h1`; trang thử nhúng bố cục dưới mục `h2` nên hạ cấp tiêu đề. */
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/**
 * Bố cục /quan-tri: tiêu đề "Quản trị gia đình", khối "Thêm thành viên" rồi "Thành viên (n)".
 * Chỉ trả nội dung của `<main>`; lề và safe-area do khung ứng dụng lo.
 */
export function AdminPageLayout({ createMember, memberList, headingLevel = 1, className }: AdminPageLayoutProps) {
  const Heading = HEADINGS[headingLevel];
  return (
    <div className={cn("flex min-w-0 flex-col gap-6", className)}>
      <header className="flex min-w-0 flex-col gap-1">
        <Heading className="text-title-2 text-text">{ADMIN_MESSAGES.pageTitle}</Heading>
        <p className="text-footnote text-text-muted">{ADMIN_MESSAGES.pageDescription}</p>
      </header>
      {createMember}
      {memberList}
    </div>
  );
}
