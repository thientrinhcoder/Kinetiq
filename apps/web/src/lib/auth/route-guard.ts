// Quyết định chặn tuyến. Hàm thuần, không đụng tới window hay router để dễ kiểm thử.
import type { SessionUser } from "@kinetiq/contracts";

export const SIGN_IN_PATH = "/dang-nhap";
export const CHANGE_PASSWORD_PATH = "/doi-mat-khau";
/** Trang mở link mời (`/moi#<mã>`) và bước tạo passkey của thành viên. */
export const INVITE_PATH = "/moi";
export const NEXT_PARAM = "tiep";
export const REASON_PARAM = "ly-do";
export const SESSION_EXPIRED_REASON = "het-phien";

/** Trạng thái phiên phía giao diện. */
export type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; user: SessionUser }
  /** `expired`: đang đăng nhập thì phiên hết; `signed-out`: vừa bấm Đăng xuất. */
  | { status: "anonymous"; reason?: "expired" | "signed-out" }
  | { status: "offline" }
  | { status: "unavailable" };

export type RouteDecision =
  | { kind: "render" }
  /** Chưa biết phiên: không hiện nội dung trang cần đăng nhập. */
  | { kind: "wait" }
  | { kind: "redirect"; to: string }
  | { kind: "offline" }
  | { kind: "unavailable" };

const BASE = "http://kinetiq.invalid";

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Đường quay lại sau đăng nhập, chỉ nhận đường nội bộ: bắt đầu bằng một `/`, không `//`, không
 * gạch chéo ngược, không ký tự điều khiển, và vẫn cùng origin sau khi trình duyệt phân giải.
 * Không nhận chính màn đăng nhập để tránh quay vòng. Sai thì trả `null`.
 */
export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  if (raw.includes("\\") || hasControlCharacter(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  if (url.pathname === SIGN_IN_PATH) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Thành viên chưa có passkey (vừa vào bằng link mời): chỉ được tạo passkey (quy tắc 7), nên mọi trang
 * khác chuyển về bước tạo passkey ở `/moi`. Tài khoản phải đổi mật khẩu tạm đi `/doi-mat-khau` trước.
 */
export function needsPasskey(user: SessionUser): boolean {
  return user.role === "member" && !user.hasPasskey && !user.mustChangePassword;
}

/**
 * Trang mở được khi chưa đăng nhập: màn đăng nhập, trang mở link mời, trang ngoại tuyến của PWA, các
 * trang thử `/thu-*`.
 */
export function isPublicPath(pathname: string): boolean {
  if (pathname === SIGN_IN_PATH || pathname === INVITE_PATH || pathname === "/offline") return true;
  const first = pathname.split("/")[1] ?? "";
  return first.startsWith("thu-");
}

/** Đường tới màn đăng nhập, mang theo đường cũ (`tiep`) và lý do nếu phiên vừa hết. */
export function signInHref(from: string | null, reason?: "expired"): string {
  const params = new URLSearchParams();
  const next = sanitizeNextPath(from);
  if (next && next !== "/") params.set(NEXT_PARAM, next);
  if (reason === "expired") params.set(REASON_PARAM, SESSION_EXPIRED_REASON);
  const query = params.toString();
  return query ? `${SIGN_IN_PATH}?${query}` : SIGN_IN_PATH;
}

/**
 * Trang hiện tại có được hiện không, hay phải chuyển đi đâu.
 * `search` là `location.search` (có hoặc không dấu `?`).
 */
export function resolveRoute({
  pathname,
  search,
  session,
}: {
  pathname: string;
  search: string;
  session: SessionState;
}): RouteDecision {
  if (pathname === SIGN_IN_PATH) {
    if (session.status !== "authenticated") return { kind: "render" };
    if (session.user.mustChangePassword) return { kind: "redirect", to: CHANGE_PASSWORD_PATH };
    if (needsPasskey(session.user)) return { kind: "redirect", to: INVITE_PATH };
    return { kind: "redirect", to: sanitizeNextPath(new URLSearchParams(search).get(NEXT_PARAM)) ?? "/" };
  }
  if (isPublicPath(pathname)) return { kind: "render" };

  switch (session.status) {
    case "loading":
      return { kind: "wait" };
    case "offline":
      return { kind: "offline" };
    case "unavailable":
      return { kind: "unavailable" };
    case "anonymous":
      if (session.reason === "signed-out") return { kind: "redirect", to: SIGN_IN_PATH };
      return { kind: "redirect", to: signInHref(`${pathname}${search}`, session.reason) };
    case "authenticated":
      if (session.user.mustChangePassword && pathname !== CHANGE_PASSWORD_PATH) {
        return { kind: "redirect", to: CHANGE_PASSWORD_PATH };
      }
      if (needsPasskey(session.user)) return { kind: "redirect", to: INVITE_PATH };
      return { kind: "render" };
  }
}
