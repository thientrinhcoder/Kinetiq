"use client";

import { JOURNAL_LIMITS, type JournalItem } from "@kinetiq/contracts";
import { useId } from "react";
import { cn } from "@/lib/utils";
import { scaleLegend } from "./journal-catalog-logic";
import { JournalFieldError } from "./journal-field-error";
import { PrivateMark } from "./journal-check-row";

const STEPS = Array.from(
  { length: JOURNAL_LIMITS.scaleMax - JOURNAL_LIMITS.scaleMin + 1 },
  (_, index) => JOURNAL_LIMITS.scaleMin + index,
);

export interface JournalScaleInputProps {
  item: JournalItem;
  value: number | null;
  onChange: (value: number | null) => void;
  readOnly: boolean;
  error?: string;
}

/**
 * Thang 1–5: năm radio thật (ẩn) trong ô 44 cao. Chạm lại ô đang chọn thì bỏ chọn (mục không được ghi). Ô chọn đổi
 * cả nền lẫn chữ, không chỉ màu.
 */
export function JournalScaleInput({ item, value, onChange, readOnly, error }: JournalScaleInputProps) {
  const id = useId();
  const legendId = `${id}-chu-thich`;
  const errorId = `${id}-loi`;
  const [low, high] = scaleLegend(item.key);
  return (
    <li className="min-w-0">
      <fieldset className="min-w-0 px-3.5 pt-2 pb-2.5" aria-describedby={error ? errorId : undefined}>
        {/* `legend` phải là con đầu của `fieldset`; thả trôi để chú thích hai đầu nằm cùng hàng. */}
        <legend className="float-left flex min-w-0 items-center gap-2 p-0 text-body text-text">
          {item.name}
          {item.isPrivate ? <PrivateMark /> : null}
        </legend>
        <span id={legendId} className="float-right mt-0.5 text-right text-caption text-text-subtle">
          {`${JOURNAL_LIMITS.scaleMin} ${low} · ${JOURNAL_LIMITS.scaleMax} ${high}`}
        </span>
        <div className="clear-both grid grid-cols-5 gap-1.5 pt-1.5">
          {STEPS.map((step) => {
            const checked = value === step;
            const edge = step === JOURNAL_LIMITS.scaleMin || step === JOURNAL_LIMITS.scaleMax;
            return (
              <label
                key={step}
                className={cn(
                  "flex h-touch cursor-pointer items-center justify-center rounded-sm border font-numeric text-headline tabular-nums",
                  "transition-[background-color,border-color,color] duration-(--duration-instant) ease-standard motion-reduce:transition-none",
                  "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus",
                  checked ? "border-action bg-action text-on-action" : "border-border-strong bg-surface text-text",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-thang`}
                  value={step}
                  checked={checked}
                  aria-label={`${item.name} ${step} trên ${JOURNAL_LIMITS.scaleMax}`}
                  aria-describedby={edge ? legendId : undefined}
                  aria-readonly={readOnly || undefined}
                  // Gắn lên từng radio (nhóm `fieldset` không nhận `aria-invalid`): form focus ô lỗi đầu tiên như
                  // các trường khác, và trình đọc màn hình báo lỗi ở radio nào người dùng đang đứng.
                  aria-invalid={error ? true : undefined}
                  className="sr-only"
                  onChange={() => {
                    if (!readOnly) onChange(step);
                  }}
                  onClick={() => {
                    // Radio đã chọn không phát `change`; chạm lại để bỏ chọn.
                    if (!readOnly && checked) onChange(null);
                  }}
                />
                <span aria-hidden="true">{step}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {error ? <JournalFieldError id={errorId} message={error} /> : null}
    </li>
  );
}
