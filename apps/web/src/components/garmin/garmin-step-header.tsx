import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const GARMIN_STEP_TOTAL = 4;

export type GarminStep = 1 | 2 | 3 | 4;

const STEP_NAMES: Record<GarminStep, string> = {
  1: "Tạo key",
  2: "Dán key",
  3: "Kiểm tra",
  4: "Kết quả",
};

export type GarminStepHeaderProps = {
  step: GarminStep;
  /** Id gán cho tiêu đề để vùng chứa trỏ `aria-labelledby` tới. */
  titleId: string;
  title: ReactNode;
  description?: ReactNode;
  /** `1` trên màn thật; trang thử dùng `2` để giữ một `h1` mỗi trang. */
  headingLevel?: 1 | 2;
  /** Biểu tượng tròn 48px đặt trên tiêu đề (dấu tích, cảnh báo…). */
  icon?: ReactNode;
  className?: string;
};

/**
 * Đầu màn chung của luồng kết nối Garmin: "Bước 2/4 · Dán key", vạch bốn đoạn (trang trí) và tiêu
 * đề. Chữ bước đứng trước tiêu đề trong DOM nên trình đọc màn hình đọc được vị trí trong luồng.
 */
export function GarminStepHeader({
  step,
  titleId,
  title,
  description,
  headingLevel = 1,
  icon,
  className,
}: GarminStepHeaderProps) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-footnote font-semibold text-text-muted">
          <span className="font-numeric tabular-nums">
            Bước {step}/{GARMIN_STEP_TOTAL}
          </span>{" "}
          · {STEP_NAMES[step]}
        </p>
        <div aria-hidden="true" className="flex gap-1">
          {([1, 2, 3, 4] as const).map((index) => (
            <span
              key={index}
              className={cn("h-1 flex-1 rounded-full", index <= step ? "bg-text-muted" : "bg-ring-track")}
            />
          ))}
        </div>
      </div>
      {icon ? (
        <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-surface-raised [&_svg]:size-6">
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-col gap-1">
        <Heading id={titleId} className="text-title-2 text-text">
          {title}
        </Heading>
        {description ? <p className="text-body text-text-muted">{description}</p> : null}
      </div>
    </div>
  );
}
