import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AppMain } from "@/components/navigation/app-main";
import { BottomNav } from "@/components/navigation/bottom-nav";
import { JournalPromptHost } from "@/components/journal/journal-prompt-host";
import { AuthGate } from "@/components/routing/auth-gate";
import { PwaClient } from "@/components/pwa/pwa-client";
import { SessionProvider } from "@/lib/auth/session-context";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Kinetiq", template: "%s · Kinetiq" },
  description: "Theo dõi hồi phục, giấc ngủ và vận động của cả gia đình từ dữ liệu Garmin.",
  applicationName: "Kinetiq",
  // Biểu tượng và màn chờ theo docs/design/pwa-assets.md. <link rel="manifest"> do app/manifest.ts sinh.
  icons: {
    icon: [
      { url: "/icons/favicon.ico", sizes: "any" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icons/favicon-16.png", type: "image/png", sizes: "16x16" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon-180.png" },
      { url: "/icons/apple-touch-icon-180.png", sizes: "180x180" },
      { url: "/icons/apple-touch-icon-167.png", sizes: "167x167" },
      { url: "/icons/apple-touch-icon-152.png", sizes: "152x152" },
      { url: "/icons/apple-touch-icon-120.png", sizes: "120x120" },
    ],
  },
  // `capable` sinh `mobile-web-app-capable`; theme-color nằm ở `viewport` bên dưới.
  appleWebApp: {
    capable: true,
    title: "Kinetiq",
    statusBarStyle: "black-translucent",
    startupImage: [
      {
        // iPhone 16 Pro (và 17 Pro), 402×874 pt @3x, chiều dọc
        url: "/splash/splash-1206x2622.png",
        media:
          "screen and (device-width: 402px) and (device-height: 874px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
      {
        // iPhone 15 Pro Max (và 16 Plus, 15 Plus), 430×932 pt @3x, chiều dọc
        url: "/splash/splash-1290x2796.png",
        media:
          "screen and (device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)",
      },
    ],
  },
  // Next không còn sinh thẻ có tiền tố apple-; Safari iOS vẫn đọc thẻ này khi thêm vào MH chính.
  other: { "apple-mobile-web-app-capable": "yes" },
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
        <SessionProvider>
          <div className="mx-auto flex min-h-dvh w-full max-w-frame min-w-0 flex-col">
            <header className="sticky top-0 z-10 bg-bg pt-(--safe-top)">
              <div className="flex h-header items-center justify-between px-gutter">
                <span className="text-headline text-text">Kinetiq</span>
                {/* Lối vào trang thử khi PWA chạy standalone (không có thanh địa chỉ); chỉ có khi build với cờ. */}
                {process.env.NEXT_PUBLIC_KINETIQ_PWA_SPIKE === "1" ? (
                  <Link
                    href="/thu-pwa"
                    className="flex min-h-touch min-w-touch items-center justify-center text-footnote text-text-muted"
                  >
                    Thử PWA
                  </Link>
                ) : null}
              </div>
            </header>
            <AppMain>
              <AuthGate>{children}</AuthGate>
              {/* Tấm nhật ký tự hiện (form tối, điền bù); chỉ chạy khi đã đăng nhập. */}
              <JournalPromptHost />
            </AppMain>
          </div>
          <BottomNav />
          <PwaClient />
        </SessionProvider>
      </body>
    </html>
  );
}
