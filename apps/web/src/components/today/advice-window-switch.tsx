"use client";

import type { AdviceWindow, DayAdvice } from "@kinetiq/contracts";
import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, useTransition, type MouseEvent } from "react";
import { focusRing, pressFeedback } from "@/components/ui/interaction";
import { cn } from "@/lib/utils";
import { windowHref, windowOptions } from "./advice-logic";

/*
 * Bộ chọn `Sáng · Chiều · Tối` (docs/design/advice-card.md mục 3). Khung xem được là liên kết; khung chưa tới là ô
 * khoá `aria-disabled` có biểu tượng khoá và giờ mở. Ô khoá theo `availableWindows` của API và cả theo đồng hồ máy
 * (đọc sau khi hydrate), nên khung chưa tới không mở được dù máy chủ và máy lệch giờ. Đổi khung là điều hướng thật
 * (Quay lại về khung trước), ô vừa bấm thành đang xem ngay trong lúc chờ dữ liệu.
 */

const MINUTE_MS = 60_000;

function subscribeMinute(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
}

/** Giờ máy làm tròn xuống phút (ổn định giữa các lần đọc); máy chủ trả `null` để không lệch lúc hydrate. */
function useDeviceMinute(): number | null {
  return useSyncExternalStore(
    subscribeMinute,
    () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS,
    () => null,
  );
}

export interface AdviceWindowSwitchProps {
  advice: Pick<DayAdvice, "date" | "window" | "availableWindows">;
  /** Tham số giữ lại khi đổi khung, ví dụ `kich-ban`. */
  keep?: Record<string, string>;
}

export function AdviceWindowSwitch({ advice, keep }: AdviceWindowSwitchProps) {
  const router = useRouter();
  const deviceNow = useDeviceMinute();
  const [pending, setPending] = useState<AdviceWindow | null>(null);
  const [isPending, startTransition] = useTransition();
  const shown = isPending && pending ? pending : advice.window;
  const options = windowOptions({ ...advice, window: shown }, deviceNow).map((option) => ({
    ...option,
    // Ô vừa bấm không khoá; ô đang xem thật vẫn theo dữ liệu.
    locked: option.locked && option.window !== advice.window,
  }));

  const go = (event: MouseEvent<HTMLAnchorElement>, target: AdviceWindow, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (target === shown) return;
    setPending(target);
    startTransition(() => router.push(href, { scroll: false }));
  };

  return (
    <nav
      aria-label="Khung giờ của lời khuyên"
      aria-busy={isPending || undefined}
      data-part="windows"
      className="grid min-w-0 grid-cols-3 gap-1 rounded-md border border-border bg-bg p-1"
    >
      {options.map((option) => {
        const time = <span className="font-normal tabular-nums">{option.start}</span>;
        if (option.locked) {
          return (
            <span
              key={option.window}
              role="link"
              aria-disabled="true"
              tabIndex={0}
              aria-label={`${option.label}, mở lúc ${option.start}`}
              data-window={option.window}
              data-locked=""
              className={cn(
                "flex h-touch min-w-0 cursor-not-allowed items-center justify-center gap-1 rounded-sm text-footnote font-normal whitespace-nowrap text-text-subtle",
                focusRing,
              )}
            >
              <Lock aria-hidden="true" className="size-3.5 shrink-0" />
              {option.label} {time}
            </span>
          );
        }
        const href = windowHref(option.window, keep);
        return (
          <a
            key={option.window}
            href={href}
            onClick={(event) => go(event, option.window, href)}
            aria-current={option.current ? "page" : undefined}
            data-window={option.window}
            className={cn(
              "flex h-touch min-w-0 items-center justify-center gap-1.5 rounded-sm text-footnote font-semibold whitespace-nowrap",
              focusRing,
              pressFeedback,
              option.current
                ? "bg-action text-on-action"
                : "text-text-muted active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
            )}
          >
            {option.label} {time}
          </a>
        );
      })}
      <p aria-live="polite" className="sr-only">
        {isPending && pending ? "Đang tải khung mới…" : ""}
      </p>
    </nav>
  );
}
