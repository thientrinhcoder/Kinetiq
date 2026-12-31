import { Check, CircleAlert } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** Một thẻ của trang cài đặt trợ lý: `section` có `h2`, neo cuộn dừng dưới đầu trang dính. */
export function SettingsCard({
  id,
  title,
  headingRef,
  aside,
  description,
  children,
}: {
  id: string;
  title: string;
  /** Nhận tiêu điểm khi điều khiển vừa dùng biến mất. */
  headingRef?: ComponentProps<"h2">["ref"];
  aside?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  const titleId = `${id}-tieu-de`;
  return (
    <section id={id} aria-labelledby={titleId} className={cn(cardVariants(), "scroll-mt-(--header-total)")}>
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex min-w-0 items-baseline justify-between gap-3">
          <h2 id={titleId} ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="min-w-0 text-headline outline-none">
            {title}
          </h2>
          {aside}
        </div>
        {description ? <p className="text-footnote text-text-muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Dòng lỗi dưới một điều khiển hoặc lỗi của một lần lưu. */
export function InlineError({ id, alert = false, children }: { id?: string; alert?: boolean; children: ReactNode }) {
  return (
    <p id={id} role={alert ? "alert" : undefined} className="flex items-start gap-1.5 text-footnote text-danger">
      <CircleAlert aria-hidden="true" className="mt-px size-4 shrink-0" />
      <span className="min-w-0 break-words">{children}</span>
    </p>
  );
}

/** Ô tích trong nhãn cao 48px, bấm được cả hàng; cùng khuôn ô tích của nhật ký. */
export function CheckField({
  label,
  error,
  errorId,
  ...props
}: Omit<ComponentProps<"input">, "type" | "className"> & { label: string; error?: string; errorId: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label className="-mx-2 flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-sm px-2 text-body text-text has-[input:disabled]:cursor-not-allowed has-[input:disabled]:text-text-subtle has-[input:focus-visible]:outline-2 has-[input:focus-visible]:-outline-offset-2 has-[input:focus-visible]:outline-solid has-[input:focus-visible]:outline-focus">
        <span className="relative flex size-6 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className="peer size-6 cursor-pointer appearance-none rounded-xs border-2 border-border-strong bg-transparent outline-none checked:border-action checked:bg-action disabled:cursor-not-allowed disabled:border-border aria-invalid:border-danger"
            {...props}
          />
          <Check
            aria-hidden="true"
            strokeWidth={2.5}
            className="pointer-events-none absolute hidden size-4 text-on-action peer-checked:block"
          />
        </span>
        <span className="min-w-0">{label}</span>
      </label>
      {error ? <InlineError id={errorId}>{error}</InlineError> : null}
    </div>
  );
}

/** `••••a1b2`; trình đọc màn hình nghe "khoá kết thúc bằng a1b2". */
export function KeyTail({ last4 }: { last4: string }) {
  return (
    <>
      <span aria-hidden="true">{`••••${last4}`}</span>
      <span className="sr-only">{`khoá kết thúc bằng ${last4}`}</span>
    </>
  );
}
