"use client";

import type { JournalItem } from "@kinetiq/contracts";
import { ArrowDown, ArrowUp, ChevronRight, Lock } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { focusRingInset } from "@/components/ui/interaction";
import { cn } from "@/lib/utils";
import { catalogItemDetail } from "./journal-catalog-logic";
import { JournalSwitch } from "./journal-switch";

export interface JournalCatalogRowProps {
  item: JournalItem;
  isFirst: boolean;
  isLast: boolean;
  /** Đang lưu bật, tắt của mục này. */
  busy: boolean;
  /** Ngoại tuyến hoặc đang sắp xếp: công tắc và mũi tên vô hiệu. */
  disabled: boolean;
  onToggle: (enabled: boolean) => void;
  onEdit: () => void;
  onMove: (direction: "up" | "down") => void;
  /** Gắn nút tên để trả focus sau khi thêm mục. */
  nameRef?: (element: HTMLButtonElement | null) => void;
  /** Gắn mũi tên để focus đi theo sau khi sắp xếp. */
  arrowRef?: (direction: "up" | "down", element: HTMLButtonElement | null) => void;
}

/** Một dòng `/toi/nhat-ky`: công tắc, nút tên mở tấm sửa, hai mũi tên sắp xếp trong nhóm. */
export function JournalCatalogRow({
  item,
  isFirst,
  isLast,
  busy,
  disabled,
  onToggle,
  onEdit,
  onMove,
  nameRef,
  arrowRef,
}: JournalCatalogRowProps) {
  const detail = catalogItemDetail(item);
  return (
    <li className="flex min-h-16 min-w-0 items-center gap-2 py-1 pr-1 pl-2.5">
      <JournalSwitch
        checked={item.enabled}
        onCheckedChange={onToggle}
        label={item.name}
        busy={busy}
        disabled={disabled}
      />
      <button
        ref={nameRef}
        type="button"
        aria-label={`Sửa ${item.name}`}
        onClick={onEdit}
        className={cn(
          "flex min-h-14 min-w-0 flex-1 items-center gap-1 rounded-sm px-1.5 text-left",
          "transition-colors duration-(--duration-instant) ease-standard active:bg-surface-pressed motion-reduce:transition-none",
          focusRingInset,
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body text-text">{item.name}</span>
          <span className="flex flex-wrap items-center gap-x-1 text-footnote text-text-muted">
            <span className="font-numeric tabular-nums">{detail}</span>
            {item.isPrivate ? (
              <span className="inline-flex items-center gap-1">
                <span aria-hidden="true">·</span>
                <Lock aria-hidden="true" className="size-3.5" />
                Riêng tư
              </span>
            ) : null}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-4.5 shrink-0 text-text-subtle" />
      </button>
      <IconButton
        ref={(element) => arrowRef?.("up", element)}
        label={`Đưa ${item.name} lên`}
        icon={<ArrowUp />}
        disabled={disabled || isFirst}
        onClick={() => onMove("up")}
      />
      <IconButton
        ref={(element) => arrowRef?.("down", element)}
        label={`Đưa ${item.name} xuống`}
        icon={<ArrowDown />}
        disabled={disabled || isLast}
        onClick={() => onMove("down")}
      />
    </li>
  );
}
