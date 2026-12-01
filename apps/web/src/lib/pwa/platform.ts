// Nhận diện nền tảng cho PWA. Hàm thuần: nhận giá trị đã đọc từ trình duyệt làm tham số.

export const A2HS_DISMISSED_KEY = "kinetiq.a2hs.dismissed";

const IOS_DEVICE = /iPhone|iPad|iPod/;
const OTHER_IOS_BROWSERS = /CriOS|FxiOS|EdgiOS|OPiOS/;

/** Safari trên iPhone/iPad. iPad đời mới báo "Macintosh" nên nhận diện qua màn cảm ứng. */
export function isIosSafari(userAgent: string, maxTouchPoints: number | undefined): boolean {
  if (!userAgent) return false;
  const isIosDevice =
    IOS_DEVICE.test(userAgent) || (userAgent.includes("Macintosh") && (maxTouchPoints ?? 0) > 1);
  return isIosDevice && userAgent.includes("Safari") && !OTHER_IOS_BROWSERS.test(userAgent);
}

export interface DisplaySignals {
  /** `navigator.standalone` (chỉ iOS có). */
  readonly navigatorStandalone: boolean | undefined;
  /** `matchMedia("(display-mode: standalone)").matches`. */
  readonly displayModeStandalone: boolean;
}

export function isStandaloneDisplay({ navigatorStandalone, displayModeStandalone }: DisplaySignals): boolean {
  return navigatorStandalone === true || displayModeStandalone;
}

export interface A2hsContext {
  readonly isIosSafari: boolean;
  readonly isStandalone: boolean;
  /** Giá trị đọc từ localStorage, `null` khi chưa có hoặc bị chặn. */
  readonly dismissedValue: string | null;
  readonly shownThisSession: boolean;
  readonly pathname: string | null;
}

/** Điều kiện hiện hướng dẫn "Thêm vào MH chính" theo docs/design/add-to-home-screen-guide.md. */
export function shouldShowA2hs(context: A2hsContext): boolean {
  return (
    context.isIosSafari &&
    !context.isStandalone &&
    context.dismissedValue === null &&
    !context.shownThisSession &&
    context.pathname === "/"
  );
}
