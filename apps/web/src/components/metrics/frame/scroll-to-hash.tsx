"use client";

import { useEffect } from "react";

/**
 * Cuộn tới mục có `id` trùng neo `#…` của địa chỉ sau khi nội dung `Suspense` đã hiện. Trình duyệt chỉ cuộn
 * tới neo lúc tải trang, khi mục chưa có trên màn, nên phải làm lại khi khối chứa mục được dựng. Không vẽ
 * gì; chuyển động mượt chỉ khi người dùng không bật `prefers-reduced-motion`.
 */
export function ScrollToHash() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    const anchor = document.getElementById(id);
    if (!anchor) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    anchor.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }, []);
  return null;
}
