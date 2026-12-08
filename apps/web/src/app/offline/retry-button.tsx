"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useState } from "react";

const OFFLINE_PATH = "/offline";

export function RetryButton() {
  const [isOnline, setIsOnline] = useState(false);

  useEffect(() => {
    const markOnline = () => setIsOnline(true);
    const markOffline = () => setIsOnline(false);
    window.addEventListener("online", markOnline);
    window.addEventListener("offline", markOffline);
    return () => {
      window.removeEventListener("online", markOnline);
      window.removeEventListener("offline", markOffline);
    };
  }, []);

  // Service worker trả trang này thay cho trang người dùng mở (ví dụ /chi-so), nên tải lại đúng
  // địa chỉ đó; chỉ khi đang ở chính /offline mới về Hôm nay.
  const retry = () => {
    if (window.location.pathname === OFFLINE_PATH) window.location.assign("/");
    else window.location.reload();
  };

  return (
    <div className="flex w-full max-w-80 flex-col items-center gap-2">
      <button
        type="button"
        onClick={retry}
        className="flex h-13 w-full items-center justify-center gap-2 rounded-md bg-action text-headline text-on-action transition-transform duration-(--duration-instant) active:scale-(--press-scale) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
      >
        <RotateCw aria-hidden="true" className="size-5" />
        Thử lại
      </button>
      <p role="status" className="min-h-4 text-caption text-text-subtle">
        {isOnline ? "Đã có mạng trở lại. Bấm Thử lại để tải trang." : ""}
      </p>
    </div>
  );
}
