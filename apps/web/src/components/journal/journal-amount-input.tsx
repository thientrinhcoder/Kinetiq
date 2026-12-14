"use client";

import type { JournalItem, JournalUnit } from "@kinetiq/contracts";
import { useId, useState } from "react";
import { formatLabValue, parseDecimalInput } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PrivateMark } from "./journal-check-row";
import { JournalFieldError } from "./journal-field-error";
import { unitLabel } from "./journal-logic";

export interface JournalAmountInputProps {
  item: JournalItem;
  unit: JournalUnit | null;
  /** Chữ thô người dùng gõ (`1800`, `2,5`); để trống là không ghi. */
  text: string;
  onChange: (text: string) => void;
  readOnly: boolean;
  error?: string;
  /** `Enter` trong ô số gửi form. */
  inputRef?: (element: HTMLInputElement | null) => void;
}

/** Ô hiển thị: đang focus thì số thô, rời ô thì đã định dạng (`1.800`); chữ không đọc được giữ nguyên. */
function displayText(text: string, focused: boolean): string {
  if (focused) return text;
  const parsed = parseDecimalInput(text);
  return parsed === null || Number.isNaN(parsed) ? text : formatLabValue(parsed);
}

/** Dòng `quantity`: tên là nhãn, ô số 132×44 bên phải có đơn vị cuối ô. */
export function JournalAmountInput({ item, unit, text, onChange, readOnly, error, inputRef }: JournalAmountInputProps) {
  const id = useId();
  const inputId = `${id}-o`;
  const unitId = `${id}-don-vi`;
  const errorId = `${id}-loi`;
  const [focused, setFocused] = useState(false);
  const label = unitLabel(unit);
  return (
    <li className="min-w-0">
      <div className="flex min-h-13 min-w-0 items-center gap-2 pr-1 pl-3.5">
        <label htmlFor={inputId} className="flex min-w-0 flex-1 items-center gap-2 text-body text-text">
          <span className="min-w-0">{item.name}</span>
          {item.isPrivate ? <PrivateMark /> : null}
        </label>
        <div
          className={cn(
            "flex h-11 w-33 shrink-0 items-center gap-1.5 rounded-sm border border-border-strong bg-surface px-3",
            "has-[input:focus-visible]:border-focus has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus",
            "has-[input[aria-invalid=true]]:border-danger",
          )}
        >
          <input
            id={inputId}
            ref={inputRef}
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            value={displayText(text, focused)}
            readOnly={readOnly}
            aria-invalid={error ? true : undefined}
            aria-describedby={[label ? unitId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(event) => onChange(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-right font-numeric text-body text-text tabular-nums outline-none"
          />
          {label ? (
            <span id={unitId} className="shrink-0 text-footnote text-text-muted">
              {label}
            </span>
          ) : null}
        </div>
      </div>
      {error ? <JournalFieldError id={errorId} message={error} /> : null}
    </li>
  );
}
