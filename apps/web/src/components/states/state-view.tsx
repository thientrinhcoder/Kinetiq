import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { StateHalo, type HaloTone } from "./state-halo";

export type StateLayout = "page" | "section" | "banner";

export type StateViewProps = Omit<ComponentProps<"div">, "title"> & {
  icon: ReactNode;
  tone: HaloTone;
  title: ReactNode;
  description?: ReactNode;
  /** Hành động tuỳ chọn, thường là Button `secondary` cỡ `sm`. */
  action?: ReactNode;
  /**
   * `page`: chiếm vùng nội dung, căn giữa (màn trống hẳn).
   * `section`: trong một thẻ hoặc một mục, gọn hơn.
   * `banner`: dải ngang trên đầu nội dung vẫn còn hiển thị (ví dụ ngoại tuyến nhưng có dữ liệu đã lưu).
   */
  layout?: StateLayout;
  spinning?: boolean;
  /**
   * Cấp tiêu đề; mặc định `h2`. Dùng `1` khi trạng thái thay cả màn (màn đó không còn `h1` nào khác).
   * Banner dùng `p` vì không mở mục mới.
   */
  headingLevel?: 1 | 2 | 3;
};

/** Khung chung của bốn trạng thái dữ liệu. Dùng EmptyState, LoadingState… thay vì gọi trực tiếp. */
export function StateView({
  icon,
  tone,
  title,
  description,
  action,
  layout = "section",
  spinning,
  headingLevel = 2,
  className,
  ...props
}: StateViewProps) {
  if (layout === "banner") {
    return (
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-surface px-4 py-3",
          className,
        )}
        {...props}
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-raised [&_svg]:size-5",
            tone === "danger" ? "text-danger" : "text-text-muted",
          )}
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-1 basis-48 flex-col">
          <p className="text-footnote font-semibold text-text">{title}</p>
          {description ? <p className="text-footnote text-text-muted">{description}</p> : null}
        </div>
        {action ? <div className="ml-auto shrink-0">{action}</div> : null}
      </div>
    );
  }

  const Heading = headingLevel === 1 ? "h1" : headingLevel === 2 ? "h2" : "h3";
  return (
    <div
      className={cn(
        "flex min-w-0 animate-fade-in flex-col items-center text-center",
        layout === "page" ? "gap-4 px-2 py-12" : "gap-3 rounded-lg bg-surface px-4 py-8",
        className,
      )}
      {...props}
    >
      <StateHalo icon={icon} tone={tone} spinning={spinning} />
      <div className="flex max-w-80 min-w-0 flex-col gap-1">
        <Heading className="text-headline text-text">{title}</Heading>
        {description ? <p className="text-footnote text-text-muted">{description}</p> : null}
      </div>
      {action ? <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}
