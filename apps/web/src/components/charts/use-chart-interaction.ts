"use client";

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { DEFAULT_CHART_WIDTH } from "./chart-geometry";

/**
 * Bề rộng thật của lòng thẻ để `viewBox` khớp số đo (338 ở 402, 366 ở 430). Dựng ở máy chủ dùng 338; sau khi
 * gắn vào trang, `ResizeObserver` cập nhật. Chiều cao không đổi nên trang không nhảy.
 */
export function useChartWidth(fallback = DEFAULT_CHART_WIDTH) {
  const [width, setWidth] = useState(fallback);
  const ref = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const update = () => {
      const measured = Math.round(node.clientWidth);
      if (measured > 0) setWidth(measured);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export interface ChartSelectionOptions {
  /** Số vị trí chọn được (ngày, khối 10 phút). */
  count: number;
  /** Vị trí mặc định khi chưa chọn (hôm nay, bây giờ). */
  defaultIndex: number;
  /** Bước của Page Up / Page Down: bảy ngày hoặc một giờ (6 khối). */
  pageStep: number;
  /** Vị trí ở toạ độ ngang `x` (px tính từ mép trái vùng vẽ). */
  indexAtX: (x: number) => number;
  /** Chọn sẵn cho ảnh chụp trang mẫu (`demoSelected`); màn thật không truyền. */
  initial?: number | null;
}

/**
 * Chọn điểm trên lớp phủ `role="slider"` (§1.5): chạm chọn vị trí gần nhất, kéo ngang chọn theo ngón tay,
 * chạm lại đúng điểm đang chọn về mặc định; ← → một bước, Page Up / Page Down `pageStep`, Home / End đầu,
 * cuối; Esc về mặc định. Lớp phủ đặt `touch-action: pan-y` nên kéo dọc vẫn cuộn trang.
 */
export function useChartSelection({ count, defaultIndex, pageStep, indexAtX, initial = null }: ChartSelectionOptions) {
  const [selected, setSelected] = useState<number | null>(initial);
  const drag = useRef<{ active: boolean; resetOnRelease: boolean }>({ active: false, resetOnRelease: false });
  const last = Math.max(0, count - 1);
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const current = selected ?? clamp(defaultIndex);

  const xOf = (event: PointerEvent<HTMLElement>) => event.clientX - event.currentTarget.getBoundingClientRect().left;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const index = clamp(indexAtX(xOf(event)));
    drag.current = { active: true, resetOnRelease: index === selected };
    if (index !== selected) setSelected(index);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current.active) return;
    const index = clamp(indexAtX(xOf(event)));
    if (index !== current) {
      drag.current.resetOnRelease = false;
      setSelected(index);
    }
  };

  const onPointerUp = () => {
    if (drag.current.active && drag.current.resetOnRelease) setSelected(null);
    drag.current = { active: false, resetOnRelease: false };
  };

  const onPointerCancel = () => {
    drag.current = { active: false, resetOnRelease: false };
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const moves: Record<string, number> = {
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      PageUp: current + pageStep,
      PageDown: current - pageStep,
      Home: 0,
      End: clamp(defaultIndex),
    };
    if (event.key === "Escape") {
      setSelected(null);
      return;
    }
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(clamp(next));
  };

  return {
    /** Vị trí đang chọn; `null` là mặc định. */
    selected,
    /** Vị trí đang hiện ở dòng đọc số (đang chọn hoặc mặc định). */
    current,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onKeyDown },
  };
}
