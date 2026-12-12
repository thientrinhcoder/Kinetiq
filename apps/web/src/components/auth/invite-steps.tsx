"use client";

import { Fingerprint, KeyRound, Link2, WifiOff } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES } from "./auth-messages";
import { AuthNotice } from "./auth-notice";
import { KinetiqMark } from "./kinetiq-mark";

/*
 * Hai màn của trang `/moi` (docs/auth-account-rules.md, quy tắc 7, 8): bước tạo passkey sau khi mở link
 * mời, và màn báo link không dùng được. Chỉ trình bày; gọi API nằm ở `app/moi/invite-screen.tsx`.
 */

/** Trạng thái nút **Tạo passkey**. */
export type InvitePasskeyStatus =
  | { kind: "idle" }
  | { kind: "adding" }
  | { kind: "cancelled" }
  /** Trình duyệt không có WebAuthn, thường là trình duyệt trong app Zalo hoặc Facebook. */
  | { kind: "unsupported" }
  | { kind: "failed" }
  | { kind: "offline" };

export type InvitePasskeyStepProps = {
  /** Họ tên người vừa vào, ví dụ "Nguyễn Thị Lan". */
  name: string;
  status?: InvitePasskeyStatus;
  /** Người đó đã có passkey (link mới sau khi đổi máy): cho phép vào thẳng, không bắt tạo thêm. */
  canSkip?: boolean;
  onCreate: () => void;
  onSkip?: () => void;
  onSignOut?: () => void;
  /** `1` trên trang `/moi`; trang thử dùng `2`. */
  headingLevel?: 1 | 2;
  className?: string;
};

const IDLE: InvitePasskeyStatus = { kind: "idle" };

function StatusNotice({ status }: { status: InvitePasskeyStatus }): ReactNode {
  switch (status.kind) {
    case "cancelled":
      return (
        <AuthNotice
          tone="info"
          icon={<KeyRound />}
          title={AUTH_MESSAGES.passkeyAddCancelled}
          description="Bấm Tạo passkey để thử lại. Bạn cần passkey để đăng nhập Kinetiq."
        />
      );
    case "unsupported":
      return <AuthNotice tone="info" icon={<KeyRound />} title={AUTH_MESSAGES.passkeyUnsupportedInvite} />;
    case "failed":
      return <AuthNotice tone="danger" title={AUTH_MESSAGES.passkeyAddFailed} />;
    case "offline":
      return (
        <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
      );
    default:
      return null;
  }
}

/** Lời chào theo tên gọi (từ cuối trong họ tên Việt): "Nguyễn Thị Lan" → "Chào Lan". */
export function greeting(name: string): string {
  const words = name.trim().split(/\s+/);
  return `Chào ${words[words.length - 1] || name}`;
}

/**
 * Bước tạo passkey cho thành viên vừa mở link mời. Một nút chính **Tạo passkey** mở hộp thoại Face ID
 * hoặc vân tay của máy; tạo xong là vào Kinetiq. Trình duyệt không hỗ trợ thì hướng dẫn mở bằng Safari
 * hoặc Chrome (trình duyệt trong app Zalo thường không có WebAuthn).
 */
export function InvitePasskeyStep({
  name,
  status = IDLE,
  canSkip = false,
  onCreate,
  onSkip,
  onSignOut,
  headingLevel = 1,
  className,
}: InvitePasskeyStepProps) {
  const id = useId();
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const adding = status.kind === "adding";

  return (
    <section
      aria-labelledby={`${id}-tieu-de`}
      aria-busy={adding || undefined}
      className={cn("flex min-w-0 flex-col gap-6", className)}
    >
      <div className="flex min-w-0 flex-col items-start gap-4">
        <KinetiqMark className="size-12" />
        <div className="flex min-w-0 flex-col gap-1">
          <Heading id={`${id}-tieu-de`} className="text-title-1 text-text wrap-anywhere">
            {greeting(name)}
          </Heading>
          <p className="text-body text-text-muted">
            Tạo passkey để đăng nhập Kinetiq bằng Face ID hoặc vân tay, không cần nhớ mật khẩu.
          </p>
        </div>
      </div>

      <StatusNotice status={status} />

      <ol className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4 text-footnote text-text-muted">
        <li className="flex min-w-0 items-start gap-3">
          <Fingerprint aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-text" />
          <span>Bấm Tạo passkey rồi xác nhận bằng Face ID, Touch ID hoặc vân tay.</span>
        </li>
        <li className="flex min-w-0 items-start gap-3">
          <KeyRound aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-text" />
          <span>Lần sau mở Kinetiq, bấm Đăng nhập bằng passkey là vào.</span>
        </li>
      </ol>

      <div className="flex min-w-0 flex-col gap-3">
        <Button
          className="w-full"
          icon={<Fingerprint />}
          loading={adding}
          loadingText="Đang chờ passkey…"
          disabled={status.kind === "unsupported"}
          onClick={onCreate}
        >
          Tạo passkey
        </Button>
        {canSkip && onSkip ? (
          <Button variant="secondary" className="w-full" disabled={adding} onClick={onSkip}>
            Để sau, vào Kinetiq
          </Button>
        ) : null}
        {onSignOut ? (
          <Button variant="ghost" className="w-full" disabled={adding} onClick={onSignOut}>
            Không phải {name.trim().split(/\s+/).at(-1)}? Đăng xuất
          </Button>
        ) : null}
      </div>
    </section>
  );
}

export type InviteProblemKind = "invalid" | "offline" | "unavailable";

/**
 * Link mời không dùng được (`410 INVITE_INVALID`: sai, hết hạn, đã dùng hoặc đã bị thay), hoặc chưa mở
 * được vì mất mạng hay máy chủ lỗi. Link hỏng thì chỉ có một lối: nhờ Admin gửi link mới.
 */
export function InviteProblem({
  kind,
  onRetry,
  retrying = false,
  headingLevel = 1,
  className,
}: {
  kind: InviteProblemKind;
  onRetry?: () => void;
  retrying?: boolean;
  headingLevel?: 1 | 2;
  className?: string;
}) {
  const id = useId();
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const invalid = kind === "invalid";

  return (
    <section aria-labelledby={`${id}-tieu-de`} className={cn("flex min-w-0 flex-col gap-6", className)}>
      <div className="flex min-w-0 flex-col items-start gap-4">
        <KinetiqMark className="size-12" />
        <Heading id={`${id}-tieu-de`} className="text-title-1 text-text">
          {invalid ? "Link mời không dùng được" : "Chưa mở được link mời"}
        </Heading>
      </div>

      {kind === "invalid" ? (
        <AuthNotice
          tone="danger"
          icon={<Link2 />}
          title={AUTH_MESSAGES.inviteInvalid}
          description="Mỗi link chỉ dùng được một lần và hết hạn sau 24 giờ."
        />
      ) : kind === "offline" ? (
        <AuthNotice tone="info" icon={<WifiOff />} title={AUTH_MESSAGES.offlineTitle} description={AUTH_MESSAGES.offlineDescription} />
      ) : (
        <AuthNotice tone="danger" title={AUTH_MESSAGES.unavailable} />
      )}

      <div className="flex min-w-0 flex-col gap-3">
        {!invalid && onRetry ? (
          <Button className="w-full" loading={retrying} loadingText="Đang thử lại…" onClick={onRetry}>
            Thử lại
          </Button>
        ) : null}
        <Link href="/dang-nhap" className={cn(buttonVariants({ variant: invalid ? "primary" : "ghost" }), "w-full")}>
          {invalid ? "Đã có passkey? Đăng nhập" : "Về trang đăng nhập"}
        </Link>
      </div>
    </section>
  );
}
