// Trang nào ẩn thanh điều hướng đáy. Hàm thuần để dễ kiểm thử.

/** Màn đăng nhập và màn buộc đổi mật khẩu: người dùng chưa vào được các tab. */
const PATHS_WITHOUT_BOTTOM_NAV: ReadonlySet<string> = new Set(["/dang-nhap", "/doi-mat-khau"]);

export function hidesBottomNav(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return PATHS_WITHOUT_BOTTOM_NAV.has(normalized);
}
