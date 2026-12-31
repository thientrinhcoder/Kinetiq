"use client";

import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import type { FailureCopy } from "@/lib/assistant/copy";
import { cn } from "@/lib/utils";

export interface FailureNoticeProps {
  copy: FailureCopy;
  /** Lỗi vừa xảy ra thì đọc ngay; lỗi mở lại từ lịch sử thì không. */
  fresh: boolean;
  /** Tin hỏng cũ hơn chỉ còn tiêu đề. */
  latest: boolean;
  onResend: () => void;
  onEdit: () => void;
}

export function FailureNotice({ copy, fresh, latest, onResend, onEdit }: FailureNoticeProps) {
  const { action } = copy;
  return (
    <div role={fresh ? "alert" : undefined} className="flex min-w-0 gap-3 rounded-md bg-surface-raised px-3.5 py-3">
      <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-footnote font-semibold text-text">{copy.title}</p>
        {latest ? <p className="text-footnote break-words text-text-muted">{copy.description}</p> : null}
        {latest && action ? (
          <div className="mt-2 flex">
            {action.kind === "link" ? (
              <Link href={action.href} className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}>
                {action.label}
              </Link>
            ) : (
              <Button variant="secondary" size="sm" onClick={action.kind === "edit" ? onEdit : onResend}>
                {action.label}
              </Button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
