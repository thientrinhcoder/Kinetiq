import { CircleSlash } from "lucide-react";
import Link from "next/link";
import { focusRing } from "@/components/ui/interaction";
import { Card } from "@/components/ui/card";
import { UNSUPPORTED_TEXT } from "@/lib/metrics/metric-display";

/**
 * Tài khoản chưa từng có số cân (docs/design/metrics-body.md mục 3.4): cân nặng và thành phần cơ thể gộp
 * một khối `Thiết bị không hỗ trợ`, không gọi bốn xu hướng `body.*`.
 */
export function BodyNeverWeighed({ href }: { href: string }) {
  return (
    <Card data-slot="body-unsupported" variant="raised" role="group" aria-label="Cân nặng và thành phần cơ thể" className="items-center gap-1 text-center">
      <CircleSlash aria-hidden="true" strokeWidth={1.75} className="size-6 text-text-subtle" />
      <p className="text-footnote font-semibold text-text">{UNSUPPORTED_TEXT}</p>
      <p className="max-w-80 text-caption text-text-subtle">
        Chưa có số cân từ Garmin hay lần khám nào. Kinetiq lấy cân nặng và thành phần cơ thể từ cân Garmin Index, số bạn ghi
        trong Garmin Connect, hoặc số đo bạn nhập mỗi lần đi khám.
      </p>
      <Link href={href} className={`mt-1 text-footnote font-semibold text-text underline underline-offset-2 ${focusRing}`}>
        Nhập số đo lần khám
      </Link>
    </Card>
  );
}
