"use client";

import { usePathname, useSelectedLayoutSegment } from "next/navigation";

/** Segment của trang ngoại tuyến (`app/offline`). */
const OFFLINE_SEGMENT = "offline";
const OFFLINE_PATH = `/${OFFLINE_SEGMENT}`;

/**
 * Đường của trang thật sự được dựng. Mất mạng, service worker trả trang /offline đã cache cho địa chỉ
 * đang mở (ví dụ /chi-so): thanh địa chỉ vẫn là /chi-so nhưng cây trang là /offline. Mọi quyết định
 * dựng theo đường (chặn tuyến, tab đáy đang chọn) phải dùng đường này để khớp HTML máy chủ, nếu không
 * React báo lỗi hydrate (#418). Chỉ gọi từ component client nằm dưới layout gốc.
 */
export function useRenderedPathname(): string {
  const pathname = usePathname();
  return useSelectedLayoutSegment() === OFFLINE_SEGMENT ? OFFLINE_PATH : pathname;
}
