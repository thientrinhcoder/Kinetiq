"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { hidesBottomNav } from "@/lib/navigation/chrome";
import { cn } from "@/lib/utils";

/** Vùng nội dung chính; đệm đáy theo việc có thanh điều hướng đáy hay không. */
export function AppMain({ children }: { children: ReactNode }) {
  const withoutNav = hidesBottomNav(usePathname());
  return (
    <main
      className={cn(
        "min-w-0 flex-1 animate-page-enter px-gutter pt-2",
        withoutNav ? "pb-[calc(var(--safe-bottom)+1rem)]" : "pb-[calc(var(--tabbar-total)+1rem)]",
      )}
    >
      {children}
    </main>
  );
}
