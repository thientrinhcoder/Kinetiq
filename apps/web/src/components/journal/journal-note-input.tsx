"use client";

import { JOURNAL_LIMITS, type JournalItem } from "@kinetiq/contracts";
import { useId } from "react";
import { PrivateMark } from "./journal-check-row";
import { JournalFieldError } from "./journal-field-error";

/** Bộ đếm chỉ đọc to khi gần chạm giới hạn. */
const COUNTER_LIVE_FROM = 450;

export interface JournalNoteInputProps {
  item: JournalItem;
  text: string;
  onChange: (text: string) => void;
  readOnly: boolean;
  error?: string;
}

/** Dòng `note`: ô chữ hai dòng tự cao tới năm dòng rồi cuộn, bộ đếm `120/500`. */
export function JournalNoteInput({ item, text, onChange, readOnly, error }: JournalNoteInputProps) {
  const id = useId();
  const inputId = `${id}-o`;
  const counterId = `${id}-dem`;
  const errorId = `${id}-loi`;
  return (
    <li className="min-w-0">
      <div className="flex min-w-0 flex-col gap-1.5 px-3.5 py-2">
        <label htmlFor={inputId} className="flex items-center gap-2 text-body text-text">
          <span className="min-w-0">{item.name}</span>
          {item.isPrivate ? <PrivateMark /> : null}
        </label>
        <textarea
          id={inputId}
          rows={2}
          maxLength={JOURNAL_LIMITS.noteMax}
          value={text}
          readOnly={readOnly}
          aria-invalid={error ? true : undefined}
          aria-describedby={[counterId, error ? errorId : null].filter(Boolean).join(" ")}
          onChange={(event) => onChange(event.target.value)}
          className="field-sizing-content max-h-[calc(5lh+1rem)] min-h-18 w-full min-w-0 resize-none rounded-sm border border-border-strong bg-surface px-3 py-2 text-body text-text outline-none focus-visible:border-focus focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-focus aria-invalid:border-danger"
        />
        <span
          id={counterId}
          aria-live={text.length >= COUNTER_LIVE_FROM ? "polite" : undefined}
          className="text-right font-numeric text-caption text-text-subtle tabular-nums"
        >
          {`${text.length}/${JOURNAL_LIMITS.noteMax}`}
        </span>
      </div>
      {error ? <JournalFieldError id={errorId} message={error} /> : null}
    </li>
  );
}
