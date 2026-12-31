"use client";

import type { AiSettings } from "@kinetiq/contracts";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button-variants";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { suggestedQuestions, type SetupCopy } from "@/lib/assistant/copy";
import { SetupCard } from "./setup-card";

export interface EmptyConversationProps {
  settings: AiSettings | null;
  loading: boolean;
  setup: SetupCopy | null;
  /** Lối vào các cuộc trước; `null` khi chưa có cuộc nào. */
  previousHref: string | null;
  disabled: boolean;
  onAsk: (question: string) => void;
}

export function EmptyConversation({ settings, loading, setup, previousHref, disabled, onAsk }: EmptyConversationProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4 py-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-title-3">Hỏi về số liệu của bạn</h2>
        <p className="text-footnote text-text-muted">
          Trợ lý xem giấc ngủ, hồi phục và tập luyện của bạn rồi trả lời.
        </p>
      </div>
      {loading ? (
        // Cao bằng bốn dòng gợi ý để không xô khi cài đặt tới.
        <Skeleton shape="block" className="h-[calc(4*3.5rem+3px)] rounded-lg" />
      ) : setup ? (
        <SetupCard copy={setup} primary />
      ) : (
        <ListGroup label="Câu hỏi gợi ý">
          {suggestedQuestions(settings?.consent.history ?? false).map((question) => (
            <li key={question}>
              <ListRow title={question} disabled={disabled} onClick={() => onAsk(question)} />
            </li>
          ))}
        </ListGroup>
      )}
      {previousHref ? (
        <Link href={previousHref} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-center")}>
          Xem các cuộc trước
        </Link>
      ) : null}
    </div>
  );
}
