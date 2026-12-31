"use client";

import { AI_DISCLAIMER, AI_LIMITS } from "@kinetiq/contracts";
import { ArrowDown, ArrowUp, Square } from "lucide-react";
import type { KeyboardEvent, RefObject } from "react";
import { IconButton } from "@/components/ui/icon-button";
import type { ActiveReply } from "@/lib/assistant/chat-controller";

/** Bộ đếm chỉ hiện khi gần chạm giới hạn. */
const COUNTER_FROM = 1_800;
/** Nút dừng nằm đúng chỗ nút gửi: bỏ qua chạm đúp ngay sau khi gửi. */
const STOP_GUARD_MS = 500;

const COUNT = new Intl.NumberFormat("vi-VN");

export interface ComposerProps {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  text: string;
  onTextChange: (text: string) => void;
  active: ActiveReply | null;
  stopFailed: boolean;
  /** Chưa gửi được lúc này (ngoại tuyến, đang tải cuộc); vẫn gõ được. */
  blocked: boolean;
  /** Màn đang có nút chính khác. */
  quiet: boolean;
  showJump: boolean;
  onJump: () => void;
  onSend: () => void;
  onStop: () => void;
}

export function Composer({
  inputRef,
  text,
  onTextChange,
  active,
  stopFailed,
  blocked,
  quiet,
  showJump,
  onJump,
  onSend,
  onStop,
}: ComposerProps) {
  const canSend = !blocked && text.trim() !== "";
  // Có chữ thì gửi được cả khi đang trả lời: câu gõ thêm có thể là câu khẩn cấp.
  const stopping = active !== null && !canSend;
  const stop = () => {
    if (active && Date.now() - active.startedAt >= STOP_GUARD_MS) onStop();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Escape" && active) {
      event.preventDefault();
      stop();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    // Bộ gõ Telex, VNI đang ghép dấu: Enter chỉ chốt chữ.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    // Bàn phím ảo không có Shift+Enter, nên Return phải là xuống dòng.
    if (window.matchMedia("(pointer: coarse)").matches) return;
    event.preventDefault();
    if (canSend) onSend();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
      className="sticky bottom-[max(var(--tabbar-total),var(--keyboard-inset,0px))] z-10 -mx-gutter flex flex-col gap-1.5 border-t border-border bg-bg px-gutter pt-2 pb-2"
    >
      {showJump ? (
        <IconButton
          variant="secondary"
          icon={<ArrowDown />}
          label="Xuống câu mới nhất"
          onClick={onJump}
          className="absolute -top-14 right-gutter"
        />
      ) : null}
      {stopFailed ? (
        <p role="alert" className="text-footnote text-text-muted">
          Chưa dừng được. Hãy thử lại.
        </p>
      ) : null}
      <div className="flex min-w-0 items-end gap-2">
        <textarea
          ref={inputRef}
          rows={1}
          maxLength={AI_LIMITS.questionMax}
          enterKeyHint="enter"
          aria-label="Câu hỏi cho trợ lý"
          placeholder="Hỏi về giấc ngủ, tập luyện…"
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          onKeyDown={onKeyDown}
          className="field-sizing-content max-h-[calc(5lh+1rem)] min-h-12 w-full min-w-0 flex-1 resize-none rounded-md border border-border-strong bg-surface px-3.5 py-[11px] text-body text-text outline-none placeholder:text-text-subtle focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus"
        />
        {/* Cùng một phần tử khi đổi gửi ↔ dừng, để tiêu điểm bàn phím không rơi về đầu trang. */}
        <IconButton
          type="button"
          variant={stopping || quiet ? "secondary" : "primary"}
          icon={stopping ? <Square /> : <ArrowUp />}
          label={stopping ? "Dừng trả lời" : "Gửi câu hỏi"}
          loading={stopping && active.stopping}
          disabled={!stopping && !canSend}
          onClick={stopping ? stop : onSend}
          className="mb-0.5"
        />
      </div>
      {text.length >= COUNTER_FROM ? (
        <p aria-live="polite" className="text-right font-numeric text-caption text-text-subtle tabular-nums">
          {`${COUNT.format(text.length)}/${COUNT.format(AI_LIMITS.questionMax)}`}
        </p>
      ) : null}
      <p className="text-caption text-text-subtle">{AI_DISCLAIMER}</p>
    </form>
  );
}
