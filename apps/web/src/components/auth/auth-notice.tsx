import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AuthNoticeTone = "danger" | "info" | "success";

/*
 * Cặp màu đều có trong docs/design/contrast-report.md:
 * - danger: chữ `text` và biểu tượng `danger` trên `recovery-low-soft` (6,01:1), viền `danger`.
 * - success: chữ `text` và biểu tượng `recovery-good` trên `recovery-good-soft`.
 * - info: chữ `text`/`text-muted` trên `surface-raised`, viền `border` trang trí.
 * Màu không đứng một mình: luôn có biểu tượng riêng cho từng loại và câu chữ.
 */
const toneClasses: Record<AuthNoticeTone, { box: string; icon: string }> = {
  danger: { box: "border-danger bg-recovery-low-soft", icon: "text-danger" },
  success: { box: "border-recovery-good bg-recovery-good-soft", icon: "text-recovery-good" },
  info: { box: "border-border bg-surface-raised", icon: "text-text-muted" },
};

const defaultIcons: Record<AuthNoticeTone, ReactNode> = {
  danger: <CircleAlert />,
  success: <CircleCheck />,
  info: <Info />,
};

export type AuthNoticeProps = Omit<ComponentProps<"div">, "title" | "role"> & {
  tone: AuthNoticeTone;
  /** Câu chính, đậm. */
  title: ReactNode;
  /** Câu phụ nói người dùng làm gì tiếp. */
  description?: ReactNode;
  /** Ghi đè biểu tượng mặc định của tone (ví dụ ổ khoá khi tài khoản bị khoá). */
  icon?: ReactNode;
};

/**
 * Thông báo trong biểu mẫu đăng nhập và tài khoản. `danger` là `role="alert"` (đọc ngay),
 * `info` và `success` là `role="status"` (đọc khi rảnh).
 */
export function AuthNotice({ tone, title, description, icon, className, ...props }: AuthNoticeProps) {
  const classes = toneClasses[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn("flex min-w-0 animate-fade-in items-start gap-3 rounded-md border px-3.5 py-3", classes.box, className)}
      {...props}
    >
      <span aria-hidden="true" className={cn("mt-0.5 flex shrink-0 [&_svg]:size-5", classes.icon)}>
        {icon ?? defaultIcons[tone]}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="text-footnote font-semibold text-text">{title}</p>
        {description ? <p className="text-footnote text-text">{description}</p> : null}
      </div>
    </div>
  );
}
