"use client";

import { Activity, CircleUser, House, NotebookPen, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { hidesBottomNav } from "@/lib/navigation/chrome";
import { getActiveNavHref, NAV_ITEMS, type NavHref } from "@/lib/navigation/nav-items";
import { useRenderedPathname } from "@/lib/navigation/use-rendered-pathname";

const NAV_ICONS: Record<NavHref, LucideIcon> = {
  "/": House,
  "/chi-so": Activity,
  "/tro-ly": Sparkles,
  "/nhat-ky": NotebookPen,
  "/toi": CircleUser,
};

export function BottomNav() {
  // Trang /offline do service worker trả thay không chọn tab nào, khớp HTML máy chủ.
  const pathname = useRenderedPathname();
  if (hidesBottomNav(pathname)) return null;
  const activeHref = getActiveNavHref(pathname);

  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-20 mx-auto w-full max-w-frame border-t border-border bg-surface pr-(--safe-right) pb-(--safe-bottom) pl-(--safe-left)"
    >
      <ul className="grid h-tabbar grid-cols-5">
        {NAV_ITEMS.map(({ href, label }) => {
          const Icon = NAV_ICONS[href];
          const isActive = href === activeHref;
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex h-full min-h-touch min-w-touch flex-col items-center justify-center gap-1 text-footnote",
                  "transition-colors duration-(--duration-fast) ease-standard motion-reduce:transition-none",
                  "focus-visible:-outline-offset-2",
                  isActive ? "font-semibold text-text" : "text-text-muted",
                )}
              >
                {isActive ? (
                  <span aria-hidden="true" className="absolute top-0 h-0.5 w-8 rounded-xs bg-text" />
                ) : null}
                <Icon aria-hidden="true" className="size-6" strokeWidth={isActive ? 2.25 : 1.75} />
                <span className="whitespace-nowrap">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
