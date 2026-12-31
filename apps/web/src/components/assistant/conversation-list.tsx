"use client";

import type { AiConversation } from "@kinetiq/contracts";
import { MessageCircle, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/states";
import { buttonVariants } from "@/components/ui/button-variants";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { IconButton } from "@/components/ui/icon-button";
import { ListGroup, ListRow } from "@/components/ui/list-row";
import { Skeleton } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import { conversationTime } from "@/lib/assistant/copy";
import { conversationHref, NEW_CONVERSATION } from "@/lib/assistant/links";
import { getAssistantSource } from "@/lib/assistant/source";
import { useSession } from "@/lib/auth/session-context";
import { resolveMockScenario } from "@/lib/data-source";
import { cn } from "@/lib/utils";

type LoadState = { status: "loading" } | { status: "error" } | { status: "ready"; conversations: AiConversation[] };

export function ConversationList({ scenario }: { scenario?: string }) {
  const { refresh } = useSession();
  const source = useMemo(() => getAssistantSource(resolveMockScenario(scenario)), [scenario]);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [confirming, setConfirming] = useState<AiConversation | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [deletedNotice, setDeletedNotice] = useState("");
  /** Chỗ tiêu điểm tới sau mỗi lần xoá: nút xoá của cuộc kế, hoặc tiêu đề khi hết dòng. */
  const [focusTarget, setFocusTarget] = useState<{ nextId: string | undefined } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    let cancelled = false;
    source.getConversations().then(
      (conversations) => {
        if (!cancelled) setState({ status: "ready", conversations });
      },
      (error: unknown) => {
        if (cancelled) return;
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setState({ status: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [source, attempt, refresh]);

  // Chạy sau khi hộp xác nhận đã đóng: lúc nó còn mở, phần sau bị `inert` nên không nhận tiêu điểm.
  useEffect(() => {
    if (!focusTarget) return;
    const button = focusTarget.nextId ? deleteButtons.current.get(focusTarget.nextId) : undefined;
    (button ?? titleRef.current)?.focus();
  }, [focusTarget]);

  const remove = async (conversation: AiConversation) => {
    setDeleting(true);
    setFailed(false);
    setDeletedNotice("");
    try {
      await source.deleteConversation(conversation.id);
    } catch (error) {
      // Đã bị xoá ở máy khác thì coi như xong.
      if (!isApiClientError(error) || error.status !== 404) {
        if (isApiClientError(error) && error.kind === "unauthorized") void refresh();
        setFailed(true);
        setDeleting(false);
        setConfirming(null);
        return;
      }
    }
    const conversations = state.status === "ready" ? state.conversations : [];
    const index = conversations.findIndex((item) => item.id === conversation.id);
    const next = conversations[index + 1] ?? conversations[index - 1];
    setState({ status: "ready", conversations: conversations.filter((item) => item.id !== conversation.id) });
    setDeleting(false);
    setConfirming(null);
    setDeletedNotice("Đã xoá cuộc trò chuyện.");
    setFocusTarget({ nextId: next?.id });
  };

  return (
    <>
      <h1 ref={titleRef} tabIndex={-1} className="text-title-2 outline-none">
        Các cuộc trò chuyện
      </h1>
      <p role="status" className="sr-only">
        {deletedNotice}
      </p>
      {failed ? (
        <p role="alert" className="rounded-md bg-surface-raised px-3.5 py-3 text-footnote text-text">
          Chưa xoá được. Hãy thử lại.
        </p>
      ) : null}
      {state.status === "loading" ? (
        <LoadingState title="Đang tải các cuộc trò chuyện…">
          <div className="flex flex-col gap-px overflow-hidden rounded-lg">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} shape="block" className="h-14 rounded-none" />
            ))}
          </div>
        </LoadingState>
      ) : state.status === "error" ? (
        <ErrorState
          layout="section"
          title="Không tải được các cuộc trò chuyện"
          onRetry={() => {
            setState({ status: "loading" });
            setAttempt((value) => value + 1);
          }}
        />
      ) : state.conversations.length === 0 ? (
        <EmptyState
          layout="section"
          icon={<MessageCircle strokeWidth={1.75} />}
          title="Chưa có cuộc trò chuyện nào"
          description="Câu hỏi bạn gửi trợ lý sẽ nằm ở đây."
          action={
            <Link
              href={conversationHref(NEW_CONVERSATION, scenario)}
              className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
            >
              Đặt câu hỏi
            </Link>
          }
        />
      ) : (
        <ListGroup label="Các cuộc trò chuyện">
          {state.conversations.map((conversation) => (
            <li key={conversation.id} className="flex min-w-0 items-center pr-1">
              <ListRow
                href={conversationHref(conversation.id, scenario)}
                title={<span className="line-clamp-2">{conversation.title}</span>}
                description={conversationTime(conversation.updatedAt)}
                className="flex-1"
              />
              <IconButton
                ref={(element) => {
                  if (element) deleteButtons.current.set(conversation.id, element);
                  else deleteButtons.current.delete(conversation.id);
                }}
                icon={<Trash2 />}
                label={`Xoá cuộc trò chuyện: ${conversation.title}`}
                onClick={() => {
                  setFailed(false);
                  setConfirming(conversation);
                }}
              />
            </li>
          ))}
        </ListGroup>
      )}
      {confirming ? (
        <ConfirmSheet
          title="Xoá cuộc trò chuyện này?"
          description={`“${confirming.title}” sẽ bị xoá hẳn. Những điều trợ lý đã ghi nhớ vẫn còn, bạn xoá được trong cài đặt.`}
          confirmLabel="Xoá cuộc trò chuyện"
          confirmVariant="danger"
          cancelLabel="Giữ lại"
          busy={deleting}
          onConfirm={() => void remove(confirming)}
          onCancel={() => setConfirming(null)}
        />
      ) : null}
    </>
  );
}
