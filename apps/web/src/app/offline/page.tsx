import { WifiOff } from "lucide-react";
import type { Metadata } from "next";
import { RetryButton } from "./retry-button";

export const metadata: Metadata = { title: "Ngoại tuyến", robots: { index: false } };

// Trang tĩnh, không chứa dữ liệu cá nhân: service worker cache trước và trả thay khi mất mạng.
export default function OfflinePage() {
  return (
    <section
      aria-labelledby="tieu-de-ngoai-tuyen"
      className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-surface-raised text-text-muted"
      >
        <WifiOff className="size-8" strokeWidth={1.75} />
      </span>
      <h1 id="tieu-de-ngoai-tuyen" className="text-title-2">
        Bạn đang ngoại tuyến
      </h1>
      <p className="max-w-80 text-body text-text-muted">
        Kinetiq cần kết nối mạng để tải dữ liệu sức khoẻ mới nhất. Hãy kiểm tra Wi-Fi hoặc dữ liệu
        di động rồi thử lại.
      </p>
      <RetryButton />
    </section>
  );
}
