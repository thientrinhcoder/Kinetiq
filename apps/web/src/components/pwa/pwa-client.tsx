"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { readIsIosSafari, readIsStandalone } from "@/lib/pwa/display-mode";
import { isLaunchUrl, LAST_TAB_STORAGE_KEY, resolveLaunchRedirect, tabToRemember } from "@/lib/pwa/last-tab";
import { A2HS_DISMISSED_KEY, shouldShowA2hs } from "@/lib/pwa/platform";
import { readStorage, writeStorage } from "@/lib/pwa/safe-storage";
import { registerServiceWorkerAfterLoad, shouldRegisterServiceWorker } from "@/lib/pwa/service-worker";
import { AddToHomeScreenSheet } from "./add-to-home-screen-sheet";

// Trạng thái trong bộ nhớ của cả phiên (không mất khi đổi trang client-side).
let launchHandled = false;
let a2hsShownThisSession = false;

/** Thời gian chờ sau khi màn Hôm nay hiện ra rồi mới mở hướng dẫn cài đặt. */
const A2HS_DELAY_MS = 2000;

/**
 * Phần client của PWA, gắn một lần trong layout gốc, không vẽ gì ngoài tấm trượt hướng dẫn:
 * đăng ký service worker, ghi nhớ và khôi phục tab đáy, hiện hướng dẫn "Thêm vào MH chính".
 */
export function PwaClient() {
  const pathname = usePathname();
  const router = useRouter();
  const [isA2hsOpen, setIsA2hsOpen] = useState(false);

  useEffect(() => {
    const canRegister = shouldRegisterServiceWorker({
      nodeEnv: process.env.NODE_ENV,
      devFlag: process.env.NEXT_PUBLIC_KINETIQ_SW_DEV,
      hasServiceWorker: "serviceWorker" in navigator,
      isSecureContext: window.isSecureContext,
    });
    return canRegister ? registerServiceWorkerAfterLoad() : undefined;
  }, []);

  // Khởi động từ màn hình chính: chuyển về tab cuối, hoặc bỏ `?nguon=pwa` khỏi thanh địa chỉ.
  useEffect(() => {
    if (launchHandled) return;
    launchHandled = true;
    const { pathname: path, search } = window.location;
    const target = resolveLaunchRedirect({
      pathname: path,
      search,
      isStandalone: readIsStandalone(),
      storedTab: readStorage(LAST_TAB_STORAGE_KEY),
      alreadyRestored: false,
    });
    if (target) router.replace(target);
    else if (isLaunchUrl(path, search)) window.history.replaceState(window.history.state, "", "/");
  }, [router]);

  useEffect(() => {
    const tab = tabToRemember(pathname);
    if (tab) writeStorage(LAST_TAB_STORAGE_KEY, tab);
  }, [pathname]);

  useEffect(() => {
    const visible = shouldShowA2hs({
      isIosSafari: readIsIosSafari(),
      isStandalone: readIsStandalone(),
      dismissedValue: readStorage(A2HS_DISMISSED_KEY),
      shownThisSession: a2hsShownThisSession,
      pathname,
    });
    if (!visible) return;
    const timer = window.setTimeout(() => {
      a2hsShownThisSession = true;
      setIsA2hsOpen(true);
    }, A2HS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!isA2hsOpen) return null;
  return (
    <AddToHomeScreenSheet
      onClose={() => {
        writeStorage(A2HS_DISMISSED_KEY, "1");
        setIsA2hsOpen(false);
      }}
    />
  );
}
