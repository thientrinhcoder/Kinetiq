import { useId } from "react";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { GARMIN_MESSAGES } from "./garmin-messages";
import { GarminStepHeader } from "./garmin-step-header";

export type GarminCheckingProps = {
  headingLevel?: 1 | 2;
  className?: string;
};

/**
 * Màn 3: đang kiểm tra key (`PUT /api/sources/garmin` chưa trả, hoặc kết nối `unverified`). Không có
 * nút: yêu cầu đã gửi thì không huỷ được, và màn tự đổi khi nơi gọi nhận kết quả.
 */
export function GarminChecking({ headingLevel = 1, className }: GarminCheckingProps) {
  const id = useId();
  const titleId = `${id}-tieu-de`;
  return (
    <section aria-labelledby={titleId} aria-busy="true" className={cn("flex min-w-0 flex-col gap-6", className)}>
      <GarminStepHeader
        step={3}
        titleId={titleId}
        headingLevel={headingLevel}
        title="Đang kiểm tra kết nối"
        icon={<Spinner className="size-6 text-text" />}
      />
      <div role="status" className="flex min-w-0 flex-col gap-1">
        <p className="text-body font-semibold text-text">{GARMIN_MESSAGES.checkingTitle}</p>
        <p className="text-footnote text-text-muted">{GARMIN_MESSAGES.checkingDescription}</p>
      </div>
    </section>
  );
}
