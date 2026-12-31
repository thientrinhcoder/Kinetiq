"use client";

import { AI_LIMITS, type AiMemory } from "@kinetiq/contracts";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ErrorState, LoadingState } from "@/components/states";
import { ConfirmSheet } from "@/components/ui/confirm-sheet";
import { IconButton } from "@/components/ui/icon-button";
import { SkeletonText } from "@/components/ui/skeleton";
import { isApiClientError } from "@/lib/api";
import type { DataSource } from "@/lib/data-source";
import { formatDate } from "@/lib/format";
import { memoryLabel } from "./ai-settings-logic";
import { InlineError, SettingsCard } from "./settings-parts";
import { useCheckSession, type Loaded } from "./use-loaded";

const newestFirst = (memories: readonly AiMemory[]) =>
  [...memories].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

/** Điều trợ lý ghi nhớ: xem và xoá từng dòng; chỉ trợ lý thêm, khi người dùng nói rõ. */
export function MemoriesCard({
  state,
  dataSource,
  offline,
  onChanged,
  onRetry,
}: {
  state: Loaded<AiMemory[]>;
  dataSource: DataSource;
  offline: boolean;
  onChanged: (memories: AiMemory[]) => void;
  onRetry: () => void;
}) {
  const checkSession = useCheckSession();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [target, setTarget] = useState<AiMemory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [failed, setFailed] = useState(false);
  /** Vị trí dòng vừa xoá: tiêu điểm sang dòng thế chỗ nó, hết dòng thì về tiêu đề. */
  const [removed, setRemoved] = useState<{ index: number } | null>(null);
  const memories = state.status === "ready" ? newestFirst(state.value) : [];

  useEffect(() => {
    if (!removed) return;
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [];
    (buttons[removed.index] ?? headingRef.current)?.focus();
  }, [removed]);

  const remove = async () => {
    if (!target) return;
    const index = memories.findIndex((item) => item.id === target.id);
    setDeleting(true);
    try {
      await dataSource.deleteAiMemory(target.id).catch((error: unknown) => {
        // Đã xoá ở máy khác: kết quả người dùng muốn đã có.
        if (!isApiClientError(error) || error.status !== 404) throw error;
      });
      onChanged(memories.filter((item) => item.id !== target.id));
      setRemoved({ index });
    } catch (error) {
      checkSession(error);
      setFailed(true);
    } finally {
      setDeleting(false);
      setTarget(null);
    }
  };

  return (
    <SettingsCard
      id="ghi-nho"
      title="Điều trợ lý ghi nhớ"
      headingRef={headingRef}
      aside={
        state.status === "ready" ? (
          <span className="shrink-0 text-footnote text-text-muted tabular-nums">
            <span aria-hidden="true">{`${memories.length}/${AI_LIMITS.memoriesMax}`}</span>
            <span className="sr-only">{`${memories.length} trên ${AI_LIMITS.memoriesMax} điều`}</span>
          </span>
        ) : null
      }
      description="Trợ lý chỉ ghi khi bạn nói rõ, ví dụ “Nhớ giúp mình là mình tập buổi sáng”."
    >
      {state.status === "loading" ? (
        <LoadingState title="Đang tải ghi nhớ…">
          <SkeletonText lines={3} />
        </LoadingState>
      ) : null}
      {state.status === "error" ? <ErrorState headingLevel={3} title="Không tải được ghi nhớ" onRetry={onRetry} /> : null}
      {state.status === "ready" && memories.length === 0 ? (
        <p className="text-footnote text-text-muted">Chưa có ghi nhớ nào.</p>
      ) : null}
      {memories.length >= AI_LIMITS.memoriesMax ? (
        <p className="text-footnote text-text">{`Đã đủ ${AI_LIMITS.memoriesMax} điều. Xoá bớt để trợ lý ghi thêm.`}</p>
      ) : null}
      {failed ? <InlineError alert>Chưa xoá được ghi nhớ. Hãy thử lại.</InlineError> : null}
      {memories.length > 0 ? (
        <ul ref={listRef} aria-label="Điều trợ lý ghi nhớ" className="flex min-w-0 flex-col">
          {memories.map((item) => (
            <li key={item.id} className="flex min-w-0 items-start gap-2 border-t border-border py-2">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-body break-words text-text">{item.content}</p>
                <p className="text-caption text-text-subtle">{`Ghi ngày ${formatDate(new Date(item.createdAt))}`}</p>
              </div>
              <IconButton
                label={memoryLabel(item.content)}
                icon={<Trash2 />}
                disabled={offline}
                onClick={() => {
                  setFailed(false);
                  setRemoved(null);
                  setTarget(item);
                }}
                className="-mr-2.5"
              />
            </li>
          ))}
        </ul>
      ) : null}
      <p role="status" className="sr-only">
        {removed ? "Đã xoá ghi nhớ." : ""}
      </p>
      {target ? (
        <ConfirmSheet
          title="Xoá ghi nhớ này?"
          description={
            <span className="break-words">{`Trợ lý sẽ không dùng “${target.content}” trong các câu trả lời sau.`}</span>
          }
          confirmLabel="Xoá ghi nhớ"
          confirmVariant="danger"
          cancelLabel="Giữ lại"
          busy={deleting}
          onConfirm={() => void remove()}
          onCancel={() => setTarget(null)}
        />
      ) : null}
    </SettingsCard>
  );
}
