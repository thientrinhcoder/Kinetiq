"use client";

import type { JournalItem } from "@kinetiq/contracts";
import { Check, Lock } from "lucide-react";
import { useId } from "react";
import { focusRing, pressFeedback } from "@/components/ui/interaction";
import { formatLabValue } from "@/lib/format";
import { cn } from "@/lib/utils";
import { JournalFieldError } from "./journal-field-error";
import { SICK_ITEM_KEY, formatAmount, unitLabel, type JournalFieldValue } from "./journal-logic";

export const SICK_EXPLANATION = "Ngày ốm không tính vào nền 28 ngày; Hồi phục tối đa 50, Strain mục tiêu tối đa 8.";

/** Chữ "Riêng tư" kèm khoá, nằm trong nhãn để trình đọc màn hình đọc cùng tên mục. */
export function PrivateMark({ iconSize = 16 }: { iconSize?: number }) {
  return (
    <span className="flex shrink-0 items-center gap-1 text-text-subtle">
      <Lock aria-hidden="true" style={{ width: iconSize, height: iconSize }} />
      <span className="text-caption">Riêng tư</span>
    </span>
  );
}

export interface JournalCheckRowProps {
  item: JournalItem;
  field: JournalFieldValue;
  onToggle: (checked: boolean) => void;
  /** Chỉ mục `dose`: bấm chip mở tấm sửa liều của ngày. */
  onEditDose?: () => void;
  readOnly: boolean;
  error?: string;
  /** `page`: chip nền `surface-raised` trên nhóm `surface`; `sheet`: chip nền `surface`. */
  variant: "sheet" | "page";
}

/** Dòng `check` và `dose` của form: ô tích thật trong nhãn bấm được cả hàng, chip liều bên phải. */
export function JournalCheckRow({ item, field, onToggle, onEditDose, readOnly, error, variant }: JournalCheckRowProps) {
  const id = useId();
  const errorId = `${id}-loi`;
  const unit = unitLabel(field.unit);
  return (
    <li className="min-w-0">
      <div className="flex min-h-13 min-w-0 items-center gap-2 pr-1.5">
        <label className="flex min-h-13 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1 pl-3.5 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus">
          <span className="relative flex size-6 shrink-0 items-center justify-center">
            <input
              type="checkbox"
              checked={field.checked}
              aria-readonly={readOnly || undefined}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                if (!readOnly) onToggle(event.target.checked);
              }}
              className="peer size-6 cursor-pointer appearance-none rounded-xs border-2 border-border-strong bg-transparent outline-none checked:border-action checked:bg-action"
            />
            <Check
              aria-hidden="true"
              strokeWidth={2.5}
              className="pointer-events-none absolute hidden size-4 text-on-action peer-checked:block"
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-center gap-2">
              <span className="min-w-0 flex-1 text-body text-text">{item.name}</span>
              {item.isPrivate ? <PrivateMark /> : null}
            </span>
            {item.key === SICK_ITEM_KEY && field.checked ? (
              <span className="text-footnote text-text-muted">{SICK_EXPLANATION}</span>
            ) : null}
          </span>
        </label>
        {item.kind === "dose" && onEditDose ? (
          <button
            type="button"
            onClick={readOnly ? undefined : onEditDose}
            aria-disabled={readOnly || undefined}
            aria-label={`Sửa liều ${item.name}, đang là ${field.amount !== null ? formatAmount(field.amount, field.unit) : "chưa có liều"}`}
            className={cn(
              "inline-flex h-touch min-w-18 shrink-0 items-center justify-center gap-1 rounded-sm border border-border-strong px-3",
              variant === "page" ? "bg-surface-raised" : "bg-surface",
              focusRing,
              pressFeedback,
            )}
          >
            <span className="font-numeric text-body font-semibold text-text tabular-nums">
              {field.amount !== null ? formatLabValue(field.amount) : "—"}
            </span>
            {unit ? <span className="text-footnote text-text-muted">{unit}</span> : null}
          </button>
        ) : null}
      </div>
      {error ? <JournalFieldError id={errorId} message={error} /> : null}
    </li>
  );
}
