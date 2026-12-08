import { useEffect, useEffectEvent, useRef } from "react";

/**
 * Chạy `effect` khi `state` đổi sau lần dựng đầu, không chạy lúc mới dựng (kể cả lần chạy lặp của
 * StrictMode). Dùng để đưa con trỏ tới ô lỗi sau khi gửi mà không giành focus khi trang mở sẵn ở
 * trạng thái lỗi (trang thử, tải lại trang).
 */
export function useOnStateChange<T>(state: T, effect: (state: T) => void) {
  const previous = useRef(state);
  const run = useEffectEvent(effect);
  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    run(state);
  }, [state]);
}
