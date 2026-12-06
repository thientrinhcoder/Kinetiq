"use client";

import { Fingerprint, X } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

export type PasskeyBannerProps = {
  /** Bấm "Thêm passkey". */
  onAdd: () => void;
  /** Bấm nút đóng: ẩn tạm. Nơi gọi tự quyết định ẩn bao lâu (ví dụ tới lần đăng nhập sau). */
  onDismiss: () => void;
  /** Đang chờ hộp thoại passkey của hệ thống. */
  adding?: boolean;
  className?: string;
};

/**
 * Dải gợi ý thêm passkey cho Admin chưa có passkey (quy tắc 7). Không chặn việc khác; đặt trên đầu
 * nội dung màn chính sau khi đăng nhập.
 */
export function PasskeyBanner({ onAdd, onDismiss, adding = false, className }: PasskeyBannerProps) {
  const id = useId();
  return (
    <section
      aria-labelledby={`${id}-tieu-de`}
      className={cn(
        "relative flex min-w-0 animate-fade-in flex-col gap-3 rounded-lg border border-border bg-surface py-3 pr-14 pl-4",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-raised text-text [&_svg]:size-5">
          <Fingerprint />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
          <h2 id={`${id}-tieu-de`} className="text-footnote font-semibold text-text">
            Thêm passkey để đăng nhập nhanh và an toàn hơn
          </h2>
          <p className="text-footnote text-text-muted">Dùng Face ID hoặc Touch ID thay cho mật khẩu trên máy này.</p>
        </div>
      </div>
      <div className="pl-12">
        <Button variant="secondary" size="sm" loading={adding} loadingText="Đang chờ passkey…" onClick={onAdd}>
          Thêm passkey
        </Button>
      </div>
      <IconButton label="Để sau" icon={<X />} disabled={adding} onClick={onDismiss} className="absolute top-1 right-1" />
    </section>
  );
}
