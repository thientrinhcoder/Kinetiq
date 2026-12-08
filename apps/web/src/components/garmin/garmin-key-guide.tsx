"use client";

import { Info, ShieldCheck } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GarminConnectLink } from "./garmin-connect-link";
import { GarminStepHeader } from "./garmin-step-header";

/** Bốn bước tạo key trên Garmin Connect, giữ ở đây để tài liệu và test đối chiếu cùng một nguồn. */
export const GARMIN_KEY_STEPS = [
  {
    title: "Mở trang Personal API trên Garmin Connect",
    detail: "Dùng nút bên dưới, đăng nhập bằng tài khoản Garmin đang ghép với đồng hồ của bạn.",
  },
  {
    title: "Tạo key mới",
    detail: "Bấm Create Key. Nếu đã có key cũ mà bạn không còn giữ, hãy xoá key đó trước: mỗi tài khoản chỉ có một key.",
  },
  {
    title: "Chấp nhận điều khoản và chọn thời hạn",
    detail: "Garmin cho chọn 30, 90, 180 hoặc 365 ngày. Chọn 365 ngày để ít phải nhập lại.",
  },
  {
    title: "Chép toàn bộ key ngay",
    detail: "Garmin chỉ hiện key một lần. Đóng trang trước khi chép thì phải tạo key mới.",
  },
] as const;

export type GarminKeyGuideProps = {
  /** Bấm "Tôi đã có key": sang màn dán key. */
  onContinue: () => void;
  /** Có thì hiện nút ghost "Để sau" (ví dụ khi mở luồng từ màn Hôm nay). */
  onCancel?: () => void;
  headingLevel?: 1 | 2;
  className?: string;
};

/** Màn 1: hướng dẫn tạo key Personal API từng bước. */
export function GarminKeyGuide({ onContinue, onCancel, headingLevel = 1, className }: GarminKeyGuideProps) {
  const id = useId();
  const titleId = `${id}-tieu-de`;
  return (
    <section aria-labelledby={titleId} className={cn("flex min-w-0 flex-col gap-6", className)}>
      <GarminStepHeader
        step={1}
        titleId={titleId}
        headingLevel={headingLevel}
        title="Tạo key Garmin"
        description="Kinetiq đọc dữ liệu từ Garmin Connect bằng key Personal API của bạn. Làm bốn bước dưới đây trên trình duyệt."
      />

      <ol className="flex min-w-0 flex-col gap-4">
        {GARMIN_KEY_STEPS.map((item, index) => (
          <li key={item.title} className="flex min-w-0 gap-3">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border-strong font-numeric text-footnote font-semibold text-text tabular-nums"
            >
              {index + 1}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5 pt-1">
              <p className="text-body font-semibold text-text">{item.title}</p>
              <p className="text-footnote text-text-muted">{item.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <GarminConnectLink />

      <div className="flex min-w-0 flex-col gap-3 rounded-md bg-surface-raised px-3.5 py-3">
        <p className="flex min-w-0 items-start gap-3 text-footnote text-text">
          <Info aria-hidden="true" className="mt-px size-5 shrink-0 text-text-muted" />
          <span>Một key dùng cho mọi đồng hồ và thiết bị trong cùng tài khoản Garmin. Không cần tạo key cho từng thiết bị.</span>
        </p>
        <p className="flex min-w-0 items-start gap-3 text-footnote text-text">
          <ShieldCheck aria-hidden="true" className="mt-px size-5 shrink-0 text-text-muted" />
          <span>Kinetiq chỉ đọc dữ liệu sức khoẻ, mã hoá key trước khi lưu và không bao giờ hiện lại key.</span>
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <Button className="w-full" onClick={onContinue}>
          Tôi đã có key
        </Button>
        {onCancel ? (
          <Button variant="ghost" className="w-full" onClick={onCancel}>
            Để sau
          </Button>
        ) : null}
      </div>
    </section>
  );
}
