import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { AriaAttributes, MouseEventHandler, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { focusRingInset, type DemoState } from "./interaction";

type ListRowBaseProps = {
  /** Biểu tượng lucide bên trái, tự gắn `aria-hidden`. */
  icon?: ReactNode;
  title: ReactNode;
  /** Dòng phụ dưới tiêu đề, ví dụ "Cập nhật lúc 22:45". */
  description?: ReactNode;
  /** Giá trị bên phải, ví dụ `58 ms`; tự dùng font-numeric tabular-nums. */
  value?: ReactNode;
  /** Phần tử phụ bên phải sau giá trị, ví dụ RecoveryBadge. */
  trailing?: ReactNode;
  className?: string;
  demoState?: DemoState;
  /** Dòng ứng với trang hoặc ngày đang mở, ví dụ ngày đang sửa trong lịch sử nhật ký. */
  "aria-current"?: AriaAttributes["aria-current"];
};

type ListRowProps = ListRowBaseProps &
  (
    | { href: string; onClick?: never; disabled?: never }
    | { href?: never; onClick: MouseEventHandler<HTMLButtonElement>; disabled?: boolean }
    | { href?: never; onClick?: never; disabled?: never }
  );

/*
 * Dòng danh sách cao tối thiểu 56px. Có `href` → Link, có `onClick` → button, không có → div tĩnh.
 * Dòng bấm được có mũi tên, nền nhấn surface-pressed (text 13,54:1, không thu nhỏ), vòng focus vẽ vào trong.
 * Vô hiệu (chỉ bản button): chữ text-subtle 6,29:1 trên surface.
 */
const rowClasses = "flex min-h-14 w-full min-w-0 items-center gap-3 px-4 py-2.5 text-left";
// Dòng nằm sát nhau trong nhóm nên chỉ đổi nền khi nhấn, không thu nhỏ.
const interactiveClasses = [
  focusRingInset,
  "transition-colors duration-(--duration-instant) ease-standard motion-reduce:transition-none",
  "active:bg-surface-pressed data-[demo-state=pressed]:bg-surface-pressed",
  "disabled:cursor-not-allowed disabled:text-text-subtle disabled:active:bg-transparent",
];

export function ListRow(props: ListRowProps) {
  const { icon, title, description, value, trailing, className, demoState, "aria-current": ariaCurrent } = props;
  const isInteractive = props.href !== undefined || props.onClick !== undefined;

  const content = (
    <>
      {icon ? (
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface-raised text-text-muted [&_svg]:size-5"
        >
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body text-current">{title}</span>
        {description ? <span className="text-footnote text-text-muted">{description}</span> : null}
      </span>
      {value || trailing ? (
        // Có cả giá trị lẫn phần phụ thì xếp chồng để tiêu đề còn đủ chỗ ở 370px
        <span className="flex shrink-0 flex-col items-end gap-1">
          {value ? <span className="font-numeric text-headline text-current tabular-nums">{value}</span> : null}
          {trailing}
        </span>
      ) : null}
      {isInteractive ? (
        <ChevronRight aria-hidden="true" className="-mr-1 size-5 shrink-0 text-text-subtle" />
      ) : null}
    </>
  );

  if (props.href !== undefined) {
    return (
      <Link
        href={props.href}
        aria-current={ariaCurrent}
        data-demo-state={demoState}
        className={cn(rowClasses, "text-text", interactiveClasses, className)}
      >
        {content}
      </Link>
    );
  }
  if (props.onClick !== undefined) {
    return (
      <button
        type="button"
        onClick={props.onClick}
        disabled={props.disabled}
        aria-current={ariaCurrent}
        data-demo-state={demoState}
        className={cn(rowClasses, "text-text", interactiveClasses, className)}
      >
        {content}
      </button>
    );
  }
  return (
    <div aria-current={ariaCurrent} className={cn(rowClasses, "text-text", className)}>
      {content}
    </div>
  );
}

/** Nhóm dòng trong một thẻ, có đường kẻ `border` giữa các dòng. */
export function ListGroup({ className, children, label }: { className?: string; children: ReactNode; label?: string }) {
  return (
    <ul
      aria-label={label}
      className={cn("flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-lg bg-surface", className)}
    >
      {children}
    </ul>
  );
}
