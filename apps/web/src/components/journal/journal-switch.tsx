"use client";

import { cn } from "@/lib/utils";
import { focusRing } from "@/components/ui/interaction";

export interface JournalSwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Tên đọc được (`aria-label`), ví dụ tên mục. Dùng `labelledBy` khi đã có nhãn hiển thị. */
  label?: string;
  labelledBy?: string;
  /** Id của mô tả hiển thị cạnh công tắc. */
  describedBy?: string;
  disabled?: boolean;
  /** Đang lưu: đặt `aria-busy`, chặn bấm, giữ trạng thái cũ cho tới khi API trả. */
  busy?: boolean;
  id?: string;
}

/*
 * Công tắc bật, tắt: vùng chạm 52×44, rãnh 48×28. Bật: rãnh `action`, núm `on-action` dịch phải; tắt: rãnh
 * `surface-raised` viền `border-strong` (3,54:1), núm `text-muted`. Trạng thái có cả vị trí núm, không chỉ màu.
 */
export function JournalSwitch({ checked, onCheckedChange, label, labelledBy, describedBy, disabled, busy, id }: JournalSwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-busy={busy || undefined}
      disabled={disabled}
      onClick={() => {
        if (!busy) onCheckedChange(!checked);
      }}
      className={cn(
        "inline-flex h-touch w-13 shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed aria-busy:cursor-progress",
        focusRing,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-7 w-12 items-center rounded-full border-2 transition-[background-color,border-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none",
          checked ? "border-action bg-action" : "border-border-strong bg-surface-raised",
          disabled && "border-border bg-surface-raised",
        )}
      >
        <span
          className={cn(
            "absolute left-0.5 size-4.5 rounded-full transition-[translate,background-color] duration-(--duration-fast) ease-standard motion-reduce:transition-none",
            checked ? "translate-x-5 bg-on-action" : "bg-text-muted",
            disabled && "bg-text-subtle",
          )}
        />
      </span>
    </button>
  );
}
