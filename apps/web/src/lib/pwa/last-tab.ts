// Ghi nhớ tab đáy cuối cùng để PWA mở lại đúng tab. Hàm thuần, không đụng tới window.

import { getActiveNavHref, NAV_ITEMS, type NavHref } from "@/lib/navigation/nav-items";

export const LAST_TAB_STORAGE_KEY = "kinetiq.lastTab";

/** Tham số `start_url` trong manifest, phân biệt mở từ màn hình chính với bấm tab Hôm nay. */
export const LAUNCH_PARAM = "nguon";
export const LAUNCH_PARAM_VALUE = "pwa";
export const START_URL = `/?${LAUNCH_PARAM}=${LAUNCH_PARAM_VALUE}`;

const ALLOWED_TABS: ReadonlySet<string> = new Set(NAV_ITEMS.map(({ href }) => href));

/**
 * Chỉ nhận giá trị trùng khớp tuyệt đối với một trong năm tab. Không chuẩn hoá, không cắt bớt,
 * nên giá trị bị sửa tay (URL ngoài, `//host`, `javascript:`) không bao giờ thành đích chuyển hướng.
 */
export function parseStoredTab(value: unknown): NavHref | null {
  if (typeof value !== "string" || !ALLOWED_TABS.has(value)) return null;
  return value as NavHref;
}

/** Tab cần ghi nhớ cho đường dẫn hiện tại; trang ngoài thanh đáy trả về `null`. */
export function tabToRemember(pathname: string | null | undefined): NavHref | null {
  return getActiveNavHref(pathname);
}

export interface LaunchContext {
  readonly pathname: string;
  /** `location.search`, ví dụ `?nguon=pwa`. */
  readonly search: string;
  readonly isStandalone: boolean;
  /** Giá trị thô đọc từ localStorage, `null` khi chưa có hoặc bị chặn. */
  readonly storedTab: unknown;
  readonly alreadyRestored: boolean;
}

/** `true` khi trang hiện tại là `start_url` của PWA (mở từ màn hình chính). */
export function isLaunchUrl(pathname: string, search: string): boolean {
  if (pathname !== "/") return false;
  return new URLSearchParams(search).get(LAUNCH_PARAM) === LAUNCH_PARAM_VALUE;
}

/** Đích chuyển hướng khi khởi động PWA, hoặc `null` nếu ở lại trang hiện tại. */
export function resolveLaunchRedirect(context: LaunchContext): NavHref | null {
  if (!context.isStandalone || context.alreadyRestored) return null;
  if (!isLaunchUrl(context.pathname, context.search)) return null;
  const tab = parseStoredTab(context.storedTab);
  if (tab === null || tab === "/") return null;
  return tab;
}
