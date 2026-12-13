"use client";

import { useEffect } from "react";

/**
 * Địa chỉ nội bộ mà một cú bấm sẽ dẫn tới, hoặc `null` khi cú bấm không rời trang (liên kết ngoài, mở tab mới,
 * tải về, chỉ đổi `#`, bấm kèm phím bổ trợ, không phải chuột trái).
 */
export function internalNavigationTarget(event: MouseEvent, currentLocation: Location): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const origin = event.target as Partial<Element> | null;
  const anchor = typeof origin?.closest === "function" ? origin.closest<HTMLAnchorElement>("a[href]") : null;
  if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return null;
  const url = new URL(anchor.href, currentLocation.href);
  if (url.origin !== currentLocation.origin) return null;
  if (url.pathname === currentLocation.pathname && url.search === currentLocation.search) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Giữ người dùng lại khi trang còn dữ liệu chưa lưu. Bấm liên kết nội bộ (Quay lại, thanh đáy…) bị chặn và
 * báo qua `onBlocked(href)` để hiện hộp xác nhận; đóng tab hay tải lại thì dùng hộp thoại của trình duyệt.
 * Điều hướng bằng `router.push` từ mã không đi qua đây nên không bị chặn.
 */
export function useLeaveGuard(active: boolean, onBlocked: (href: string) => void): void {
  useEffect(() => {
    if (!active) return;
    const onClick = (event: MouseEvent) => {
      const href = internalNavigationTarget(event, window.location);
      if (href === null) return;
      event.preventDefault();
      event.stopPropagation();
      onBlocked(href);
    };
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    // Pha bắt (capture) để chặn trước khi `Link` của Next xử lý cú bấm.
    document.addEventListener("click", onClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [active, onBlocked]);
}
