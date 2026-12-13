import { cva, type VariantProps } from "class-variance-authority";
import { CircleCheck, CircleMinus, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/*
 * Huy hiệu chỉ hiển thị, không bấm được (không có trạng thái nhấn/focus). Cần bấm thì dùng Button.
 * Mọi cặp màu nằm trong docs/design/contrast-report.md.
 */
export const badgeVariants = cva(
  "inline-flex max-w-full min-w-0 shrink-0 items-center gap-1 font-semibold whitespace-nowrap [&_svg]:shrink-0",
  {
    variants: {
      tone: {
        neutral: "bg-surface-raised text-text-muted", // 7,55:1
        strain: "bg-surface-raised text-strain", // 6,59:1
        sleep: "bg-surface-raised text-sleep", // 6,15:1
        stress: "bg-surface-raised text-stress", // 8,15:1
        good: "bg-recovery-good-soft text-recovery-good", // 9,13:1
        fair: "bg-recovery-fair-soft text-recovery-fair", // 9,28:1
        low: "bg-recovery-low-soft text-recovery-low", // 6,01:1
        "good-solid": "bg-recovery-good text-on-status", // 11,43:1
        "fair-solid": "bg-recovery-fair text-on-status", // 11,81:1
        "low-solid": "bg-recovery-low text-on-status", // 7,03:1
        // Cần chú ý hoặc cần soát (không phải hồi phục): luôn kèm biểu tượng và chữ
        attention: "bg-attention-soft text-attention", // 9,28:1
      },
      size: {
        sm: "h-6 rounded-xs px-2 text-caption [&_svg]:size-3.5",
        md: "h-7 rounded-sm px-2.5 text-footnote [&_svg]:size-4",
      },
    },
    defaultVariants: { tone: "neutral", size: "md" },
  },
);

export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    /** Biểu tượng lucide đứng trước chữ, tự gắn `aria-hidden`. */
    icon?: ReactNode;
  };

export function Badge({ className, tone, size, icon, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, size }), className)} {...props}>
      {icon ? (
        <span aria-hidden="true" className="contents">
          {icon}
        </span>
      ) : null}
      <span className="truncate py-0.5">{children}</span>
    </span>
  );
}

export type RecoveryLevel = "good" | "fair" | "low";

/** Nhãn và biểu tượng cố định của ba mức hồi phục (docs/design/contrast-report.md). */
export const RECOVERY_LEVELS: Record<RecoveryLevel, { label: string; icon: LucideIcon }> = {
  good: { label: "Hồi phục tốt", icon: CircleCheck },
  fair: { label: "Hồi phục vừa", icon: CircleMinus },
  low: { label: "Cần nghỉ ngơi", icon: TriangleAlert },
};

/** Ngưỡng điểm hồi phục: ≥ 67 tốt, 34–66 vừa, ≤ 33 cần nghỉ. */
export function getRecoveryLevel(score: number): RecoveryLevel {
  if (score >= 67) return "good";
  if (score >= 34) return "fair";
  return "low";
}

export type RecoveryBadgeProps = Omit<BadgeProps, "tone" | "icon" | "children"> & {
  level: RecoveryLevel;
  /** `solid`: khối màu đặc chữ tối, dùng khi cần nổi bật trên ảnh hoặc vòng điểm. */
  appearance?: "soft" | "solid";
  /** Ghi đè chữ mặc định khi cần ngắn hơn; biểu tượng vẫn giữ. */
  children?: ReactNode;
};

/** Chip hồi phục: luôn có biểu tượng và chữ, màu không là tín hiệu duy nhất. */
export function RecoveryBadge({ level, appearance = "soft", children, ...props }: RecoveryBadgeProps) {
  const { label, icon: Icon } = RECOVERY_LEVELS[level];
  const tone = appearance === "solid" ? (`${level}-solid` as const) : level;
  return (
    <Badge tone={tone} icon={<Icon strokeWidth={2.25} />} {...props}>
      {children ?? label}
    </Badge>
  );
}
