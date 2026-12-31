"use client";

import type { AiQuota, AiSettings } from "@kinetiq/contracts";
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ChatEntry } from "@/lib/assistant/chat-controller";
import { describeFailure } from "@/lib/assistant/copy";
import { formatTime } from "@/lib/format";
import { EmergencyCard } from "./emergency-card";
import { EvidenceCards } from "./evidence-cards";
import { FailureNotice } from "./failure-notice";
import { MessageText } from "./message-text";

export interface ChatMessageProps {
  entry: ChatEntry;
  latest: boolean;
  /** Câu ở dòng hoạt động; `null` khi tin này không đang được viết. */
  activity: string | null;
  /** Chỉ truyền cho tin hỏng, để tin khác không vẽ lại khi cài đặt đổi. */
  settings: AiSettings | null;
  quota: AiQuota | null;
  onResend: () => void;
  onEdit: () => void;
  onLeave: () => void;
}

/** Một tin. Tin cũ không vẽ lại khi chữ mới tới, nên cuộc dài vẫn mượt. */
export const ChatMessage = memo(function ChatMessage({
  entry,
  latest,
  activity,
  settings,
  quota,
  onResend,
  onEdit,
  onLeave,
}: ChatMessageProps) {
  const time = formatTime(Date.parse(entry.createdAt));
  if (entry.role === "user") {
    return (
      <li title={time} className="flex min-w-0 flex-col">
        <p className="ml-auto w-fit max-w-[85%] rounded-lg bg-surface-raised px-4 py-2.5 text-body break-words whitespace-pre-wrap text-text">
          <span className="sr-only">Bạn hỏi: </span>
          {entry.content}
        </p>
      </li>
    );
  }
  return (
    <li
      title={time}
      aria-busy={activity !== null || undefined}
      className="flex min-w-0 flex-col gap-3 text-body break-words text-text"
    >
      <span className="sr-only">Trợ lý trả lời:</span>
      {entry.emergency ? (
        <EmergencyCard content={entry.content} fresh={entry.fresh} />
      ) : (
        <MessageText content={entry.content} cuts={entry.cuts} animated={activity !== null} />
      )}
      {activity !== null ? (
        <p className="flex min-h-6 items-center gap-2 text-footnote text-text-muted">
          <Spinner className="size-4" />
          {activity}
        </p>
      ) : null}
      {!entry.emergency && entry.evidence.length > 0 ? (
        <EvidenceCards evidence={entry.evidence} animated={entry.fresh} onLeave={onLeave} />
      ) : null}
      {entry.status === "stopped" ? (
        <div className="flex flex-col items-start">
          <p className="text-caption text-text-subtle">Bạn đã dừng câu trả lời.</p>
          {latest ? (
            <Button variant="ghost" size="sm" className="-ml-3.5" onClick={onResend}>
              Hỏi lại
            </Button>
          ) : null}
        </div>
      ) : null}
      {entry.failure ? (
        <FailureNotice
          copy={describeFailure(entry.failure, settings, quota)}
          fresh={entry.fresh}
          latest={latest}
          onResend={onResend}
          onEdit={onEdit}
        />
      ) : null}
    </li>
  );
});
