"use client";

import { CircleAlert } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { DemoState } from "./interaction";

/*
 * Ô nhập 48px cao, chữ 16px (nhỏ hơn thì Safari iOS tự phóng to).
 * Viền border-strong 3,88:1 trên surface. Focus: viền và vòng `focus` 9,99:1.
 * Lỗi: viền danger 6,51:1, kèm biểu tượng và chữ lỗi, không chỉ đổi màu.
 * Vô hiệu: nền bg, chữ text-subtle 6,79:1, viền `border` (trang trí; WCAG miễn ngưỡng cho điều
 * khiển vô hiệu) để phân biệt rõ với ô đang dùng được.
 */
const fieldBoxClasses = [
  "flex h-12 w-full min-w-0 items-center gap-2 rounded-sm border border-border-strong bg-surface px-3.5",
  "transition-[border-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none",
  "has-[input:focus-visible]:border-focus has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus",
  "data-[demo-state=focus]:border-focus data-[demo-state=focus]:outline-2 data-[demo-state=focus]:outline-offset-2 data-[demo-state=focus]:outline-solid data-[demo-state=focus]:outline-focus",
  "has-[input[aria-invalid=true]]:border-danger",
  "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:border-border has-[input:disabled]:bg-bg",
];

export type TextFieldProps = Omit<ComponentProps<"input">, "size"> & {
  /** Nhãn hiển thị phía trên, luôn có (không dùng placeholder thay nhãn). */
  label: string;
  /** Gợi ý dưới ô, ví dụ "Theo giờ Việt Nam". */
  hint?: ReactNode;
  /** Thông báo lỗi; có giá trị thì ô chuyển sang trạng thái lỗi và `aria-invalid`. */
  error?: ReactNode;
  /** Đơn vị hoặc chữ phụ ở cuối ô, ví dụ "phút", "kg". */
  suffix?: ReactNode;
  /** Chỉ dùng ở trang trưng bày để vẽ tĩnh vòng focus. */
  demoState?: Extract<DemoState, "focus">;
};

/** Ô nhập một dòng kèm nhãn, gợi ý và lỗi đã nối `aria-describedby`. */
export function TextField({
  label,
  hint,
  error,
  suffix,
  demoState,
  id,
  className,
  disabled,
  required,
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = hint ? `${inputId}-goi-y` : undefined;
  const errorId = error ? `${inputId}-loi` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label
        htmlFor={inputId}
        className={cn("text-footnote font-semibold text-text", disabled && "text-text-subtle")}
      >
        {label}
        {required ? (
          <span className="font-normal text-text-muted"> (bắt buộc)</span>
        ) : null}
      </label>
      <div data-demo-state={demoState} className={cn(fieldBoxClasses)}>
        <input
          id={inputId}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-text-subtle",
            "disabled:cursor-not-allowed disabled:text-text-subtle",
          )}
          {...props}
        />
        {suffix ? (
          <span className={cn("shrink-0 text-footnote text-text-muted", disabled && "text-text-subtle")}>
            {suffix}
          </span>
        ) : null}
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
