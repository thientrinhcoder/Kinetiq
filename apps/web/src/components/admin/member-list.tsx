"use client";

import { KeyRound, ShieldCheck, Sparkles, User, Users } from "lucide-react";
import { useId } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/ui/section-header";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES } from "./admin-messages";
import type { MemberSummary } from "./admin-types";

export type MemberListState =
  | { kind: "loading" }
  /** `retrying`: đang tải lại sau khi bấm Thử lại. */
  | { kind: "error"; retrying?: boolean }
  /** Thứ tự giữ nguyên như máy chủ trả: Admin trước, rồi theo ngày tạo tăng dần. */
  | { kind: "ready"; members: MemberSummary[] };

export type MemberListProps = {
  state: MemberListState;
  onRetry?: () => void;
  /** `id` của tài khoản vừa tạo, để dòng đó có điểm nhấn và nhãn "Vừa thêm". */
  highlightId?: string;
  /** Cấp tiêu đề "Thành viên (n)"; mặc định `h2`. */
  headingLevel?: 2 | 3;
  className?: string;
};

/**
 * Mục "Thành viên (n)" của /quan-tri: mỗi tài khoản một dòng tĩnh (không bấm được, F1.3 chưa có
 * sửa hay xoá). Vai trò và trạng thái mật khẩu là huy hiệu có biểu tượng và chữ, không chỉ màu.
 */
export function MemberList({ state, onRetry, highlightId, headingLevel = 2, className }: MemberListProps) {
  const titleId = `${useId()}-thanh-vien`;
  const count = state.kind === "ready" ? state.members.length : undefined;

  return (
    <section aria-labelledby={titleId} className={cn("flex min-w-0 flex-col gap-3", className)}>
      <SectionHeader titleId={titleId} level={headingLevel} title={ADMIN_MESSAGES.listTitle(count)} />
      {state.kind === "loading" ? <MemberListSkeleton /> : null}
      {state.kind === "error" ? (
        <ErrorState
          title={ADMIN_MESSAGES.listErrorTitle}
          description={ADMIN_MESSAGES.listErrorDescription}
          headingLevel={3}
          onRetry={onRetry}
          retrying={state.retrying}
        />
      ) : null}
      {state.kind === "ready" ? (
        <>
          <ul aria-label={ADMIN_MESSAGES.listLabel} className="flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-lg bg-surface">
            {state.members.map((member) => (
              <MemberRow key={member.id} member={member} highlighted={member.id === highlightId} />
            ))}
          </ul>
          {state.members.every((member) => member.role === "admin") ? (
            <EmptyState
              title={ADMIN_MESSAGES.listEmptyTitle}
              description={ADMIN_MESSAGES.listEmptyDescription}
              icon={<Users strokeWidth={1.75} />}
              headingLevel={3}
            />
          ) : null}
        </>
      ) : null}
    </section>
  );
}

/** Chữ cái đầu của tên gọi (từ cuối trong họ tên Việt): "Trần Thị Lan" → "L". */
export function memberInitial(name: string): string {
  const words = name.trim().split(/\s+/);
  const given = words[words.length - 1] ?? "";
  return Array.from(given.normalize("NFC"))[0]?.toLocaleUpperCase("vi-VN") ?? "?";
}

function MemberRow({ member, highlighted }: { member: MemberSummary; highlighted: boolean }) {
  const isAdmin = member.role === "admin";
  const created = formatDate(new Date(member.createdAt));

  return (
    <li
      data-highlighted={highlighted || undefined}
      className={cn(
        "relative flex min-w-0 items-start gap-3 px-4 py-3",
        // Điểm nhấn nhẹ: nền nổi và vạch trái màu xanh; nghĩa nằm ở nhãn "Vừa thêm".
        highlighted &&
          "animate-fade-in bg-surface-raised before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-recovery-good",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full font-semibold text-body",
          isAdmin ? "bg-action text-on-action" : "bg-surface-pressed text-text",
        )}
      >
        {memberInitial(member.name)}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-col">
          <p className="text-body font-semibold text-text">{member.name}</p>
          <p className="text-footnote wrap-anywhere text-text-muted">{member.email}</p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge size="sm" tone="neutral" icon={isAdmin ? <ShieldCheck /> : <User />} className={cn(isAdmin && "text-text")}>
            {isAdmin ? ADMIN_MESSAGES.roleAdmin : ADMIN_MESSAGES.roleMember}
          </Badge>
          {member.mustChangePassword ? (
            <Badge size="sm" tone="fair" icon={<KeyRound />}>
              {ADMIN_MESSAGES.pendingPassword}
            </Badge>
          ) : null}
          {highlighted ? (
            <Badge size="sm" tone="good" icon={<Sparkles />}>
              {ADMIN_MESSAGES.justAdded}
            </Badge>
          ) : null}
        </div>
        <p className="font-numeric text-caption text-text-subtle tabular-nums">
          <time dateTime={member.createdAt}>{ADMIN_MESSAGES.createdOn(created)}</time>
        </p>
      </div>
    </li>
  );
}

function MemberListSkeleton() {
  return (
    <LoadingState title={ADMIN_MESSAGES.listLoading}>
      <div className="flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-lg bg-surface">
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex min-w-0 items-start gap-3 px-4 py-3">
            <Skeleton shape="circle" className="size-10" />
            <div className="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">
              <Skeleton shape="title" className="w-2/5" />
              <Skeleton className="w-3/5" />
              <Skeleton className="h-6 w-24 rounded-xs" />
            </div>
          </div>
        ))}
      </div>
    </LoadingState>
  );
}
