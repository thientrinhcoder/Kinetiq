import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { ErrorState } from "@/components/states";
import { cardVariants } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Khung dùng chung của mọi biểu đồ (docs/design/charts.md §1.3, §1.4, §10): `figure` có `data-chart`,
 * `data-state`, `aria-labelledby` trỏ tiêu đề, `aria-describedby` trỏ câu tóm tắt `sr-only`. Thành phần ở đây
 * không dùng hook, nên dùng được ở cả server component lẫn client component.
 */

export type ChartKind = "trend" | "intraday" | "sleep-stages" | "hr-zones" | "route-unsupported";
export type ChartState = "full" | "empty" | "learning" | "partial" | "unsupported" | "loading" | "error";

/** Id ổn định cho tiêu đề và câu tóm tắt từ một gốc: `bieu-do-hrv` → `bieu-do-hrv-tieu-de`, `…-tom-tat`. */
export function chartIds(base: string) {
  return { title: `${base}-tieu-de`, summary: `${base}-tom-tat` };
}

/** Gốc id từ mã chỉ số: `hrv.night_avg` → `bieu-do-hrv-night-avg`. */
export function chartIdFromCode(code: string): string {
  return `bieu-do-${code.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`;
}

export type ChartFigureProps = Omit<ComponentProps<"figure">, "children"> & {
  chart: ChartKind;
  state: ChartState;
  idBase: string;
  /** Câu tóm tắt cho trình đọc màn hình; luôn có, kể cả khi trống hoặc không hỗ trợ. */
  summary: string;
  busy?: boolean;
  children: ReactNode;
};

/** Vỏ thẻ biểu đồ: `Card` (`p-4 gap-3`) dựng thành `figure`. */
export function ChartFigure({ chart, state, idBase, summary, busy, className, children, ...props }: ChartFigureProps) {
  const ids = chartIds(idBase);
  return (
    <figure
      data-chart={chart}
      data-state={state}
      aria-labelledby={ids.title}
      aria-describedby={ids.summary}
      aria-busy={busy || state === "loading" ? true : undefined}
      className={cn(cardVariants(), "m-0 w-full min-w-0", className)}
      {...props}
    >
      <p id={ids.summary} className="sr-only">
        {summary}
      </p>
      {children}
    </figure>
  );
}

/** Cấp tiêu đề thẻ biểu đồ: `h3` khi nằm trong một mục, `h2` khi chính thẻ là đầu mục của màn. */
export type ChartHeadingLevel = 2 | 3;

/** Tiêu đề thẻ biểu đồ `text-headline` (cao 24), mặc định `h3`, phần phụ bên phải. */
export function ChartTitle({
  id,
  children,
  aside,
  level = 3,
  className,
}: {
  id: string;
  children: ReactNode;
  aside?: ReactNode;
  level?: ChartHeadingLevel;
  /** Đổi kiểu chữ tiêu đề khi thẻ biểu đồ nằm lồng trong thẻ khác (theo kiểu tiêu đề mục của thẻ chứa). */
  className?: string;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex min-h-6 min-w-0 items-baseline justify-between gap-3">
      <Heading id={id} className={cn("min-w-0 text-headline text-text", className)}>
        {children}
      </Heading>
      {aside ? <span className="shrink-0 text-caption text-text-subtle">{aside}</span> : null}
    </div>
  );
}

/**
 * Khối thay vùng vẽ khi trống hoặc không hỗ trợ: biểu tượng 24px `text-subtle`, câu chính `text-footnote`,
 * câu phụ `text-caption`; cao đúng bằng phần thân trạng thái đầy đủ để trang không nhảy.
 */
export function ChartStateBlock({
  icon,
  title,
  description,
  height,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  height: number;
  children?: ReactNode;
}) {
  return (
    <div
      data-part="state"
      className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-sm bg-surface-raised px-4 text-center"
      style={{ height }}
    >
      <span aria-hidden="true" className="mb-1 text-text-subtle [&_svg]:size-6">
        {icon}
      </span>
      <p className="text-footnote font-semibold text-text">{title}</p>
      {description ? <p className="max-w-72 text-caption text-text-subtle">{description}</p> : null}
      {children}
    </div>
  );
}

/** Lỗi gọi API: `ErrorState` cỡ mục, tiêu đề `h3`, cùng chiều cao phần thân. */
export function ChartErrorBlock({ height }: { height: number }) {
  return (
    <div className="flex min-w-0 flex-col justify-center" style={{ height }}>
      <ErrorState layout="section" headingLevel={3} className="px-3 py-4" />
    </div>
  );
}

/** Khung xương phần thân biểu đồ, bọc bởi chữ ẩn `Đang tải …` của `LoadingState` ở nơi gọi. */
export function ChartSkeletonBlock({ className, style }: { className?: string; style?: CSSProperties }) {
  return <Skeleton className={cn("rounded-sm", className)} style={style} />;
}

/**
 * Chip hiệu chỉnh trong biểu đồ (`Đang học cơ thể bạn (5/14 ngày)`, `Thiếu dữ liệu đeo`, `Tạm tính`,
 * `Đang hiệu chỉnh (2/3 ngày)`): cùng kiểu với chip của `CalibrationNotes`, xuống dòng thay vì cắt chữ.
 */
export function ChartChip({ icon, emphasis = false, children }: { icon: ReactNode; emphasis?: boolean; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-start gap-1 rounded-xs bg-surface-raised px-2 py-0.5 text-left text-caption font-semibold",
        "[&_svg]:mt-0.5 [&_svg]:size-3.5 [&_svg]:shrink-0",
        emphasis ? "text-text" : "text-text-muted",
      )}
    >
      <span aria-hidden="true" className="contents">
        {icon}
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

/** Nền gạch chéo cho khối HTML (ô chú giải, thanh thời gian): Vận động 45°, Không đo −45°, khác chiều nhau. */
export const HATCH_BACKGROUND = {
  activity: "bg-surface-raised bg-[repeating-linear-gradient(45deg,var(--color-activity)_0_1.5px,transparent_1.5px_6px)]",
  unmeasured:
    "bg-surface-raised bg-[repeating-linear-gradient(-45deg,var(--color-unmeasured)_0_1px,transparent_1px_6px)]",
} as const;

/** Ô màu chú giải 10×10 (`rounded-xs`); `pattern` cho gạch chéo của Vận động và Không đo. */
export function LegendSwatch({ className, pattern }: { className?: string; pattern?: "activity" | "unmeasured" }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2.5 shrink-0 rounded-xs", pattern ? HATCH_BACKGROUND[pattern] : className)}
    />
  );
}

/**
 * Mẫu gạch chéo: Vận động 45°, nét 1,5px `activity`, cách 6px; Không đo −45°, nét 1px `unmeasured`
 * (§5.1). Hai chiều gạch khác nhau để không dựa vào màu.
 */
export function HatchPattern({ id, kind }: { id: string; kind: "activity" | "unmeasured" }) {
  const activity = kind === "activity";
  return (
    <defs>
      <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${activity ? 45 : -45})`}>
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="6"
          strokeWidth={activity ? 1.5 : 1}
          className={activity ? "stroke-activity" : "stroke-unmeasured"}
        />
      </pattern>
    </defs>
  );
}
