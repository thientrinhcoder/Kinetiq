"use client";

import { Clock, Fingerprint, KeyRound, Link2, RefreshCw, ShieldCheck, Sparkles, User, Users, WifiOff } from "lucide-react";
import { useId, useRef, useState } from "react";
import { AUTH_MESSAGES } from "@/components/auth/auth-messages";
import { AuthNotice } from "@/components/auth/auth-notice";
import { useOnStateChange } from "@/components/auth/use-on-state-change";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionHeader } from "@/components/ui/section-header";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES } from "./admin-messages";
import type { MemberInviteLink, MemberSummary } from "./admin-types";
import { InviteLink } from "./invite-link";

export type MemberListState =
  | { kind: "loading" }
  /** `retrying`: đang tải lại sau khi bấm Thử lại. */
  | { kind: "error"; retrying?: boolean }
  /** Thứ tự giữ nguyên như máy chủ trả: Admin trước, rồi theo ngày tạo tăng dần. */
  | { kind: "ready"; members: MemberSummary[] };

/**
 * Kết quả **Tạo link mới** của một dòng, do trang giữ, ánh xạ từ `POST /api/admin/users/{id}/invite`:
 * 201 → `issued`; 404 `MEMBER_NOT_FOUND` → `member-not-found`; 400 `CANNOT_INVITE_ADMIN` →
 * `cannot-invite-admin`; 403 → `forbidden`; mất mạng → `offline`; còn lại → `unavailable`.
 */
export type MemberReissueState = { memberId: string } & (
  | { kind: "submitting" }
  | { kind: "issued"; invite: MemberInviteLink }
  | { kind: "member-not-found" }
  | { kind: "cannot-invite-admin" }
  | { kind: "forbidden" }
  | { kind: "offline" }
  | { kind: "unavailable" }
);

export type MemberListProps = {
  state: MemberListState;
  /** Thời điểm so hạn link mời (ms), để biết link đang chờ hay đã quá hạn. */
  now: number;
  /** Trạng thái tạo link mới của dòng đang thao tác. */
  reissue?: MemberReissueState;
  /** Gọi sau bước xác nhận trong dòng; không truyền thì không có nút **Tạo link mới** (trang thử). */
  onReissue?: (memberId: string) => void;
  /** Dòng đang mở bước xác nhận lúc dựng; chỉ trang thử dùng. */
  defaultConfirmingId?: string | null;
  onRetry?: () => void;
  /** `id` của tài khoản vừa tạo, để dòng đó có điểm nhấn và nhãn "Vừa thêm". */
  highlightId?: string;
  /** Cấp tiêu đề "Thành viên (n)"; mặc định `h2`. */
  headingLevel?: 2 | 3;
  className?: string;
};

/**
 * Mục "Thành viên (n)" của /quan-tri: mỗi tài khoản một dòng. Vai trò, passkey và link mời là huy hiệu
 * có biểu tượng và chữ, không chỉ màu. Dòng thành viên có nút **Tạo link mới**, bấm thì mở bước xác nhận
 * ngay trong dòng (cảnh báo người đó bị đăng xuất) trước khi gọi `onReissue`.
 */
export function MemberList({
  state,
  now,
  reissue,
  onReissue,
  defaultConfirmingId = null,
  onRetry,
  highlightId,
  headingLevel = 2,
  className,
}: MemberListProps) {
  const titleId = `${useId()}-thanh-vien`;
  const count = state.kind === "ready" ? state.members.length : undefined;
  const [confirmingId, setConfirmingId] = useState<string | null>(defaultConfirmingId);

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
              <MemberRow
                key={member.id}
                member={member}
                now={now}
                highlighted={member.id === highlightId}
                reissue={reissue?.memberId === member.id ? reissue : undefined}
                confirming={confirmingId === member.id}
                onRequestReissue={onReissue ? () => setConfirmingId(member.id) : undefined}
                onCancelReissue={() => setConfirmingId(null)}
                onConfirmReissue={() => {
                  setConfirmingId(null);
                  onReissue?.(member.id);
                }}
              />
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

function ReissueNotice({ state, name }: { state: MemberReissueState; name: string }) {
  switch (state.kind) {
    case "issued":
      return (
        <AuthNotice
          tone="success"
          title={ADMIN_MESSAGES.reissued(name)}
          description={<InviteLink invite={state.invite} className="mt-1" />}
        />
      );
    case "member-not-found":
      return <AuthNotice tone="danger" title={ADMIN_MESSAGES.reissueMemberNotFound} />;
    case "cannot-invite-admin":
      return <AuthNotice tone="danger" title={ADMIN_MESSAGES.reissueAdmin} />;
    case "forbidden":
      return <AuthNotice tone="danger" title={AUTH_MESSAGES.forbidden} />;
    case "offline":
      return (
        <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
      );
    case "unavailable":
      return <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} />;
    default:
      return null;
  }
}

type MemberRowProps = {
  member: MemberSummary;
  now: number;
  highlighted: boolean;
  reissue?: MemberReissueState;
  confirming: boolean;
  onRequestReissue?: () => void;
  onCancelReissue: () => void;
  onConfirmReissue: () => void;
};

function MemberRow({
  member,
  now,
  highlighted,
  reissue,
  confirming,
  onRequestReissue,
  onCancelReissue,
  onConfirmReissue,
}: MemberRowProps) {
  const isAdmin = member.role === "admin";
  const created = formatDate(new Date(member.createdAt));
  const inviteExpired = member.inviteExpiresAt !== null && Date.parse(member.inviteExpiresAt) <= now;
  const submitting = reissue?.kind === "submitting";
  const requestButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmId = `${useId()}-xac-nhan`;

  // Mở bước xác nhận: con trỏ tới nút an toàn "Để sau". Đóng: trả con trỏ về nút "Tạo link mới".
  useOnStateChange(confirming, (open) => {
    if (open) cancelButton.current?.focus();
    else requestButton.current?.focus();
  });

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
          {isAdmin ? null : member.hasPasskey ? (
            <Badge size="sm" tone="good" icon={<Fingerprint />}>
              {ADMIN_MESSAGES.hasPasskey}
            </Badge>
          ) : (
            <Badge size="sm" tone="fair" icon={<Fingerprint />}>
              {ADMIN_MESSAGES.noPasskey}
            </Badge>
          )}
          {member.inviteExpiresAt !== null ? (
            <Badge size="sm" tone={inviteExpired ? "low" : "neutral"} icon={inviteExpired ? <Clock /> : <Link2 />}>
              {inviteExpired ? ADMIN_MESSAGES.inviteExpired : ADMIN_MESSAGES.invitePending}
            </Badge>
          ) : null}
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
        <p className="flex min-w-0 flex-col font-numeric text-caption text-text-subtle tabular-nums">
          <time dateTime={member.createdAt}>{ADMIN_MESSAGES.createdOn(created)}</time>
          {member.inviteExpiresAt !== null ? (
            <time dateTime={member.inviteExpiresAt}>{ADMIN_MESSAGES.inviteRowExpiry(member.inviteExpiresAt, inviteExpired)}</time>
          ) : null}
        </p>
        {!isAdmin && onRequestReissue ? (
          <div className="flex min-w-0 flex-col gap-3 pt-1">
            {reissue ? <ReissueNotice state={reissue} name={member.name} /> : null}
            {confirming ? (
              <div
                role="group"
                aria-labelledby={confirmId}
                className="flex min-w-0 animate-fade-in flex-col gap-3 rounded-md bg-surface-raised p-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <p id={confirmId} className="text-footnote font-semibold text-text">
                    {ADMIN_MESSAGES.reissueConfirmTitle(member.name)}
                  </p>
                  <p className="text-footnote text-text-muted">{ADMIN_MESSAGES.reissueConfirmBody}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="danger" size="sm" icon={<RefreshCw />} onClick={onConfirmReissue}>
                    {ADMIN_MESSAGES.reissueConfirm}
                  </Button>
                  <Button ref={cancelButton} variant="ghost" size="sm" onClick={onCancelReissue}>
                    {ADMIN_MESSAGES.reissueCancel}
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                ref={requestButton}
                variant="secondary"
                size="sm"
                icon={<RefreshCw />}
                loading={submitting}
                loadingText={ADMIN_MESSAGES.reissuing}
                onClick={onRequestReissue}
                className="self-start"
              >
                {ADMIN_MESSAGES.reissueAction}
              </Button>
            )}
          </div>
        ) : null}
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
