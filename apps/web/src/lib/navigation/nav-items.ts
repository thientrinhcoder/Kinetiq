// Năm mục của thanh điều hướng đáy. Hàm thuần, không phụ thuộc React để dễ kiểm thử.

export type NavHref = "/" | "/chi-so" | "/tro-ly" | "/nhat-ky" | "/toi";

export interface NavItem {
  readonly href: NavHref;
  readonly label: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "Hôm nay" },
  { href: "/chi-so", label: "Chỉ số" },
  { href: "/tro-ly", label: "Trợ lý" },
  { href: "/nhat-ky", label: "Nhật ký" },
  { href: "/toi", label: "Tôi" },
];

/** Trang con của Hôm nay nằm ngoài tiền tố `/`: màn giải thích điểm `/diem/2026-12-01/hoi-phuc`. */
const TODAY_CHILD_PREFIXES = ["/diem/"] as const;

/**
 * Mục đang chọn theo tiền tố đường dẫn: `/chi-so/giac-ngu` → `/chi-so`.
 * `/` chỉ khớp chính xác, trừ trang con của Hôm nay (`/diem/…`). Trả về `null` khi không thuộc mục nào.
 */
export function getActiveNavHref(pathname: string | null | undefined): NavHref | null {
  if (!pathname) return null;
  const path = pathname.split(/[?#]/, 1)[0] ?? "";
  if (!path.startsWith("/")) return null;
  const normalized = path.replace(/\/+$/, "") || "/";
  if (TODAY_CHILD_PREFIXES.some((prefix) => normalized.startsWith(prefix))) return "/";

  for (const { href } of NAV_ITEMS) {
    if (href === "/") {
      if (normalized === "/") return href;
    } else if (normalized === href || normalized.startsWith(`${href}/`)) {
      return href;
    }
  }
  return null;
}
