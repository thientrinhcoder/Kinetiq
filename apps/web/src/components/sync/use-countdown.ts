import { useEffect, useEffectEvent, useState } from "react";
import { remainingSeconds } from "./countdown";

/**
 * Số giây còn chờ của `source`, đếm theo đồng hồ máy và tính lại khi app quay về từ nền (iOS dừng
 * bộ hẹn giờ khi PWA ở nền). Mỗi đối tượng `source` mới bắt đầu lại từ `totalSec`; về 0 thì gọi
 * `onEnd` một lần. `totalSec` không có hoặc ≤ 0 → 0.
 */
export function useCountdown(source: object, totalSec: number | undefined, onEnd?: () => void): number {
  const [tick, setTick] = useState<{ source: object; remaining: number } | null>(null);
  const ended = useEffectEvent(() => onEnd?.());
  const total = totalSec !== undefined && totalSec > 0 ? totalSec : 0;

  useEffect(() => {
    if (total === 0) return;
    const startedAt = Date.now();
    let done = false;
    const update = () => {
      if (done) return;
      const remaining = remainingSeconds(total, startedAt, Date.now());
      setTick({ source, remaining });
      if (remaining === 0) {
        done = true;
        window.clearInterval(timer);
        ended();
      }
    };
    const timer = window.setInterval(update, 1000);
    document.addEventListener("visibilitychange", update);
    return () => {
      done = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [source, total]);

  if (total === 0) return 0;
  return tick?.source === source ? tick.remaining : Math.ceil(total);
}
