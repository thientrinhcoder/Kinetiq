import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { BottomNav } from "@/components/navigation/bottom-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kinetiq", template: "%s · Kinetiq" },
  description: "Theo dõi hồi phục, giấc ngủ và vận động của cả gia đình từ dữ liệu Garmin.",
  applicationName: "Kinetiq",
  appleWebApp: { title: "Kinetiq", statusBarStyle: "black-translucent" },
};

// `viewport-fit=cover` để env(safe-area-inset-*) có giá trị; màu trùng --color-bg.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0c0f",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <div className="mx-auto flex min-h-dvh w-full max-w-frame min-w-0 flex-col">
          <header className="sticky top-0 z-10 bg-bg pt-(--safe-top)">
            <div className="flex h-header items-center px-gutter">
              <span className="text-headline text-text">Kinetiq</span>
            </div>
          </header>
          <main className="min-w-0 flex-1 animate-page-enter px-gutter pt-2 pb-[calc(var(--tabbar-total)+1rem)]">
            {children}
          </main>
        </div>
        <BottomNav />
      </body>
    </html>
  );
}
