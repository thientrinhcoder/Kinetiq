"use client";

import { ChevronDown, CircleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Ô chọn dùng `<select>` gốc (bánh xe chọn của iOS tốt hơn danh sách tự dựng cho hàng chục lựa chọn).
 * Hộp giống TextField: 48px cao, chữ 16px, viền border-strong 3,88:1 trên surface, lỗi viền danger kèm
 * biểu tượng và chữ.
 */
const fieldBoxClasses = [
  "relative flex h-12 w-full min-w-0 items-center rounded-sm border border-border-strong bg-surface",
  "transition-[border-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none",
  "has-[select:focus-visible]:border-focus has-[select:focus-visible]:outline-2 has-[select:focus-visible]:outline-offset-2 has-[select:focus-visible]:outline-solid has-[select:focus-visible]:outline-focus",
  "has-[select[aria-invalid=true]]:border-danger",
  "has-[select:disabled]:cursor-not-allowed has-[select:disabled]:border-border has-[select:disabled]:bg-bg",
];

export type SelectFieldProps = Omit<ComponentProps<"select">, "size"> & {
  /** Nhãn hiển thị phía trên, luôn có. */
  label: string;
  hint?: ReactNode;
  /** Thông báo lỗi; có giá trị thì ô chuyển sang trạng thái lỗi và `aria-invalid`. */
  error?: ReactNode;
  /** Các `<option>` hoặc `<optgroup>`. */
  children: ReactNode;
};

/** Ô chọn một giá trị kèm nhãn, gợi ý và lỗi đã nối `aria-describedby`. */
export function SelectField({
  label,
  hint,
  error,
  id,
  className,
  disabled,
  required,
  children,
  ...props
}: SelectFieldProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const hintId = hint ? `${selectId}-goi-y` : undefined;
  const errorId = error ? `${selectId}-loi` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label
        htmlFor={selectId}
        className={cn("text-footnote font-semibold text-text", disabled && "text-text-subtle")}
      >
        {label}
        {required ? <span className="font-normal text-text-muted"> (bắt buộc)</span> : null}
      </label>
      <div className={cn(fieldBoxClasses)}>
        <select
          id={selectId}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-full min-w-0 flex-1 appearance-none rounded-sm bg-transparent pr-11 pl-3.5 text-body text-text outline-none",
            "disabled:cursor-not-allowed disabled:text-text-subtle",
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 right-3.5 size-5 -translate-y-1/2 text-text-muted",
            disabled && "text-text-subtle",
          )}
        />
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
    </div>
  );
}
