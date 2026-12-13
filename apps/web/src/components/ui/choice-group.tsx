"use client";

import { CircleAlert } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ChoiceOption<V extends string> {
  value: V;
  label: ReactNode;
  /** Nội dung phụ hiện ngay dưới lựa chọn này, chỉ khi nó đang được chọn (ví dụ ô năm bỏ thuốc). */
  details?: ReactNode;
}

export interface ChoiceGroupProps<V extends string> {
  /** Tên nhóm, hiển thị làm `legend`. */
  legend: string;
  /** Tên chung của các radio (bắt buộc để mũi tên lên xuống đổi lựa chọn). */
  name: string;
  value: V;
  options: readonly ChoiceOption<V>[];
  onChange: (value: V) => void;
  hint?: ReactNode;
  error?: ReactNode;
  /** Khoá thay đổi nhưng không làm xám (đang lưu): bấm vào không đổi lựa chọn. */
  readOnly?: boolean;
  disabled?: boolean;
  className?: string;
}

/*
 * Nhóm radio thật trong `fieldset` có `legend` hiển thị; mỗi lựa chọn là `label` cao 48px nên cả hàng
 * bấm được. Vòng 20px vẽ bằng `appearance-none`: viền border-strong 3,88:1, chọn rồi viền và chấm `text`.
 */
export function ChoiceGroup<V extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  hint,
  error,
  readOnly,
  disabled,
  className,
}: ChoiceGroupProps<V>) {
  const id = useId();
  const hintId = hint ? `${id}-goi-y` : undefined;
  const errorId = error ? `${id}-loi` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset
      disabled={disabled}
      aria-describedby={describedBy}
      className={cn("flex min-w-0 flex-col gap-1.5", className)}
    >
      <legend className={cn("mb-1.5 p-0 text-footnote font-semibold text-text", disabled && "text-text-subtle")}>
        {legend}
      </legend>
      <div className="flex min-w-0 flex-col">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <div key={option.value} className="min-w-0">
              <label
                className={cn(
                  "-mx-2 flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-sm px-2 text-body text-text",
                  "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus",
                  "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:text-text-subtle",
                )}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={checked}
                  aria-readonly={readOnly || undefined}
                  onChange={() => {
                    if (!readOnly) onChange(option.value);
                  }}
                  className={cn(
                    "size-5 shrink-0 cursor-pointer appearance-none rounded-full border-2 border-border-strong bg-transparent outline-none",
                    "checked:border-text checked:bg-[radial-gradient(circle,var(--color-text)_0,var(--color-text)_4px,transparent_4.5px)]",
                    "disabled:cursor-not-allowed disabled:border-border",
                  )}
                />
                <span className="min-w-0">{option.label}</span>
              </label>
              {checked && option.details ? <div className="ml-8 pb-2">{option.details}</div> : null}
            </div>
          );
        })}
      </div>
      {error ? (
        <p id={errorId} className="flex items-start gap-1.5 text-footnote text-danger">
          <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-footnote text-text-subtle">
          {hint}
        </p>
      ) : null}
    </fieldset>
  );
}
