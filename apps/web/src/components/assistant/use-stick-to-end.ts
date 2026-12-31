import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** Cách cuối trang chừng này trở lại thì vẫn coi là đang ở cuối. */
const NEAR_END_PX = 80;

function distanceToEnd(): number {
  return document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
}

export interface StickToEnd {
  /** Người dùng đang đọc ở trên: hiện nút xuống cuối. */
  away: boolean;
  /** Về cuối ngay và bám theo chữ mới. */
  toEnd: () => void;
  /** Đứng ở một vị trí cũ, không bám. */
  restore: (scrollY: number) => void;
  /** Đang bám thì về lại cuối (sau khi khung đổi kích thước). */
  settle: () => void;
}

/** Trang bám theo cuối danh sách khi nội dung cao lên, trừ khi người dùng đã cuộn lên. */
export function useStickToEnd(content: RefObject<HTMLElement | null>, enabled: boolean): StickToEnd {
  const pinned = useRef(true);
  const lastY = useRef(0);
  const [away, setAway] = useState(false);

  const track = useCallback(() => {
    // Chữ mới có thể cao lên ngay trước khi sự kiện cuộn cũ tới, nên xa cuối chưa đủ: phải thật sự cuộn lên.
    if (distanceToEnd() <= NEAR_END_PX) pinned.current = true;
    else if (window.scrollY < lastY.current) pinned.current = false;
    lastY.current = window.scrollY;
    setAway(!pinned.current);
  }, []);
  const toEnd = useCallback(() => {
    pinned.current = true;
    setAway(false);
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
  }, []);
  const restore = useCallback(
    (scrollY: number) => {
      pinned.current = false;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      track();
    },
    [track],
  );
  const settle = useCallback(() => {
    if (enabled && pinned.current) toEnd();
  }, [enabled, toEnd]);

  // Trình duyệt trả vị trí cuộn cũ khi tải lại trang sẽ giành chỗ với việc bám cuối; màn này tự đặt vị trí.
  useEffect(() => {
    window.history.scrollRestoration = "manual";
    return () => {
      window.history.scrollRestoration = "auto";
    };
  }, []);

  useEffect(() => {
    if (!enabled || !content.current) return;
    // ResizeObserver chạy sau bố cục, trước khi vẽ: chữ mới và vị trí cuộn hiện cùng một khung hình.
    const observer = new ResizeObserver(() => (pinned.current ? toEnd() : track()));
    observer.observe(content.current);
    lastY.current = window.scrollY;
    window.addEventListener("scroll", track, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", track);
      pinned.current = true;
    };
  }, [content, enabled, toEnd, track]);

  return { away: enabled && away, toEnd, restore, settle };
}
