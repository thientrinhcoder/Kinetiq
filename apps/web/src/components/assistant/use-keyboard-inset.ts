import { useEffect, type RefObject } from "react";

/** Che ít hơn chừng này là thanh công cụ Safari co giãn, không phải bàn phím. */
const KEYBOARD_MIN_PX = 100;

/**
 * Đặt `--keyboard-inset` lên phần tử: phần đáy bị bàn phím ảo che. iOS không co khung trang khi mở bàn phím, chỉ co
 * `visualViewport`, nên phần tử dính đáy phải tự nhích lên.
 */
export function useKeyboardInset(target: RefObject<HTMLElement | null>, onChange: () => void): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame = 0;
    let current = 0;
    const measure = () => {
      frame = 0;
      // Phóng to bằng hai ngón cũng co visualViewport.
      const covered = viewport.scale > 1.01 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      const inset = covered < KEYBOARD_MIN_PX ? 0 : Math.round(covered);
      if (inset === current) return;
      current = inset;
      target.current?.style.setProperty("--keyboard-inset", `${inset}px`);
      onChange();
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(measure);
    };
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
    };
  }, [target, onChange]);
}
