// Đọc tín hiệu trình duyệt rồi gọi hàm thuần trong platform.ts. Chỉ gọi ở client.

import { isIosSafari, isStandaloneDisplay } from "./platform";

export function readIsStandalone(): boolean {
  return isStandaloneDisplay({
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone,
    displayModeStandalone: window.matchMedia("(display-mode: standalone)").matches,
  });
}

export function readIsIosSafari(): boolean {
  return isIosSafari(navigator.userAgent, navigator.maxTouchPoints);
}
