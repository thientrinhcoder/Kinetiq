import type { Metadata } from "next";
import { AuthSessionProbe } from "./auth-session-probe";
import { DisplayProbe } from "./display-probe";
import { InstallGuideProbe } from "./install-guide-probe";
import { KeyboardProbe } from "./keyboard-probe";
import { PasskeyProbe } from "./passkey-probe";
import { SessionProbe } from "./session-probe";

export const metadata: Metadata = { title: "Thử PWA", robots: { index: false, follow: false } };

// Trang spike cho chủ dự án mở trên iPhone đã cài PWA; không nằm trong thanh điều hướng đáy.
// Checklist đi kèm: docs/spikes/ios-pwa.md.
export default function PwaSpikePage() {
  return (
    <section aria-labelledby="tieu-de-thu-pwa" className="flex flex-col gap-3">
      <h1 id="tieu-de-thu-pwa" className="text-title-2">
        Thử PWA trên iOS
      </h1>
      <p className="text-footnote text-text-muted">
        Trang kiểm thử nội bộ. Ghi kết quả vào docs/spikes/ios-pwa.md. Ô nhập bàn phím nằm ở cuối
        trang.
      </p>
      <DisplayProbe />
      <AuthSessionProbe />
      <SessionProbe />
      <PasskeyProbe />
      <InstallGuideProbe />
      <KeyboardProbe />
    </section>
  );
}
