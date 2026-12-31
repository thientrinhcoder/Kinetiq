"use client";

import { ChevronRight, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button-variants";
import { IconButton } from "@/components/ui/icon-button";
import { readStorage, writeStorage } from "@/lib/pwa/safe-storage";
import { cn } from "@/lib/utils";

export const AI_INVITE_STORAGE_KEY = "kinetiq.aiInviteDismissed";

const noSubscription = () => () => {};

/**
 * Lời mời tìm hiểu AI ở cuối thẻ khuyến nghị. Chỉ hiện sau khi đọc được máy này chưa ẩn nó, nên không nháy với người đã
 * ẩn; nằm cuối thẻ nên không đẩy lời khuyên. Ẩn là ẩn hẳn trên máy này.
 */
export function AdviceAiInvite({ headingId }: { headingId: string }) {
  const stored = useSyncExternalStore(
    noSubscription,
    () => readStorage(AI_INVITE_STORAGE_KEY) !== null,
    () => true,
  );
  const [dismissed, setDismissed] = useState(false);
  if (stored || dismissed) return null;

  const dismiss = () => {
    writeStorage(AI_INVITE_STORAGE_KEY, "1");
    setDismissed(true);
    document.getElementById(headingId)?.focus();
  };

  return (
    <div data-part="ai-invite" className="flex min-w-0 items-start gap-2 border-t border-border pt-3">
      <Sparkles aria-hidden="true" className="mt-px size-4 shrink-0 text-text-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-footnote font-semibold text-text">Muốn AI phân tích số của bạn?</p>
        <p className="text-footnote text-text-muted">Tuỳ chọn. Xem dữ liệu nào được gửi đi trước khi bật.</p>
        <Link
          href="/toi/tro-ly#dong-y"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-3.5 self-start")}
        >
          Tìm hiểu
          <ChevronRight aria-hidden="true" />
        </Link>
      </div>
      <IconButton label="Ẩn lời mời dùng AI" icon={<X />} onClick={dismiss} className="-mt-3 -mr-2.5" />
    </div>
  );
}
