"use client";

import { Check, Clock, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ADMIN_MESSAGES } from "./admin-messages";
import type { MemberInviteLink } from "./admin-types";

type CopyState = "idle" | "copied" | "failed";

/**
 * Link mời vừa phát: địa chỉ đầy đủ (chọn được để chép tay), nút **Sao chép link** đổi thành "Đã chép"
 * trong 2 giây, và giờ hết hạn. Máy chủ không đọc lại được link cũ, nên đây là lần duy nhất Admin thấy nó.
 */
export function InviteLink({ invite, className }: { invite: MemberInviteLink; className?: string }) {
  const [copy, setCopy] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopy("copied");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopy("idle"), 2000);
    } catch {
      // Trình duyệt chặn bộ nhớ tạm (trang http qua LAN, quyền bị từ chối): link vẫn hiện để chép tay.
      setCopy("failed");
    }
  };

  return (
    <span className={cn("flex min-w-0 flex-col gap-2", className)}>
      <span className="text-caption text-text-subtle">{ADMIN_MESSAGES.inviteLinkLabel}</span>
      <span
        data-invite-url
        className="rounded-md bg-surface-pressed px-3 py-2 font-numeric text-footnote break-all text-text select-all"
      >
        {invite.url}
      </span>
      <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <Button
          variant="secondary"
          size="sm"
          icon={copy === "copied" ? <Check /> : <Copy />}
          onClick={() => void handleCopy()}
          aria-label={copy === "copied" ? "Đã chép link mời" : ADMIN_MESSAGES.copyLink}
        >
          {copy === "copied" ? ADMIN_MESSAGES.copiedLink : ADMIN_MESSAGES.copyLink}
        </Button>
        <span className="flex min-w-0 items-center gap-1.5 text-footnote text-text-muted">
          <Clock aria-hidden="true" className="size-4 shrink-0" />
          <time dateTime={invite.expiresAt}>{ADMIN_MESSAGES.inviteExpiresAt(invite.expiresAt)}</time>
        </span>
      </span>
      <span className="text-footnote text-text-muted">{ADMIN_MESSAGES.inviteOneTime}</span>
      <span role="status" className={copy === "failed" ? "text-footnote text-text-muted" : "sr-only"}>
        {copy === "failed" ? ADMIN_MESSAGES.copyLinkFailed : copy === "copied" ? "Đã chép link mời." : ""}
      </span>
    </span>
  );
}
