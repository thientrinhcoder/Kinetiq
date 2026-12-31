"use client";

import { TREND_BUCKETS, type TrendBucket, type TrendRange } from "@kinetiq/contracts";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { focusRingInset, type DemoState } from "@/components/ui/interaction";
import {
  autoTrendBucket,
  hasTrendBuckets,
  TREND_BUCKET_LABELS,
  TREND_BUCKET_PARAM,
  TREND_BUCKET_SLUGS,
  TREND_RANGE_OPTIONS,
  TREND_RANGE_PARAM,
  trendBucketFits,
  trendRangeLabel,
  trendRangeParam,
  trendRangePhrase,
} from "@/lib/metrics/trend-range";
import { cn } from "@/lib/utils";

/*
 * Bộ chọn khoảng `7 ngày | 30 ngày | 90 ngày | 1 năm | Tất cả` và bộ chọn kỳ `Ngày | Tuần | Tháng | Năm`
 * (docs/design/charts.md §3). Chọn thì ghi `?khoang=` hoặc `?ky=` lên URL bằng `router.replace` (không cuộn,
 * không thêm lịch sử); trang server đọc lại tham số và tải dữ liệu mới. Trong lúc chờ, biểu đồ cũ giữ nguyên
 * và biểu đồ trong cùng `RangeScope` đặt `aria-busy`.
 */

/** Kỳ và số ngày mà một biểu đồ đang vẽ, để bộ chọn kỳ biết API đã tự chọn gì ở khoảng `Tất cả`. */
interface ShownPeriod {
  bucket: TrendBucket;
  days: number;
}

interface RangeScopeValue {
  /** Khoảng đang chờ dữ liệu; `null` khi không chờ. */
  pendingRange: TrendRange | null;
  /** Lựa chọn đang chờ, viết cho dòng `Đang tải …`; `null` khi không chờ. */
  pendingText: string | null;
  /** Đổi khoảng trên URL trong một transition; kỳ đã chọn bị bỏ vì có thể không hợp khoảng mới. */
  navigate: (range: TrendRange) => void;
  navigateBucket: (bucket: TrendBucket, range: TrendRange) => void;
  shown: Readonly<Record<string, ShownPeriod>>;
  report: (id: string, period: ShownPeriod | null) => void;
}

const RangeScopeContext = createContext<RangeScopeValue | null>(null);

function useRangeNavigation(): RangeScopeValue {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [target, setTarget] = useState<{ range: TrendRange; text: string } | null>(null);
  const [shown, setShown] = useState<Record<string, ShownPeriod>>({});
  const report = useCallback((id: string, period: ShownPeriod | null) => {
    setShown((old) => {
      const next = { ...old };
      if (period === null) delete next[id];
      else next[id] = period;
      return next;
    });
  }, []);
  const go = (next: { range: TrendRange; text: string }, change: (params: URLSearchParams) => void) => {
    // Đọc query lúc bấm (không dùng `useSearchParams`) để trang tĩnh không cần ranh giới Suspense.
    const params = new URLSearchParams(window.location.search);
    change(params);
    setTarget(next);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  };
  return {
    pendingRange: isPending ? (target?.range ?? null) : null,
    pendingText: isPending ? (target?.text ?? null) : null,
    navigate: (range) =>
      go({ range, text: trendRangePhrase(range) }, (params) => {
        params.set(TREND_RANGE_PARAM, trendRangeParam(range));
        params.delete(TREND_BUCKET_PARAM);
      }),
    navigateBucket: (bucket, range) =>
      go({ range, text: `theo ${TREND_BUCKET_LABELS[bucket].toLowerCase()}` }, (params) =>
        params.set(TREND_BUCKET_PARAM, TREND_BUCKET_SLUGS[bucket]),
      ),
    shown,
    report,
  };
}

/**
 * Bọc một mục "Xu hướng": bộ chọn và các biểu đồ bên trong dùng chung trạng thái chờ, để mọi biểu đồ
 * cùng `aria-busy` khi đổi khoảng. Không có `RangeScope` thì bộ chọn tự đổi URL.
 */
export function RangeScope({ children }: { children: ReactNode }) {
  const value = useRangeNavigation();
  return <RangeScopeContext.Provider value={value}>{children}</RangeScopeContext.Provider>;
}

/** Lựa chọn đang chờ của `RangeScope` gần nhất (`90 ngày`, `theo tháng`); ngoài `RangeScope` luôn `null`. */
export function usePendingTrend(): string | null {
  return useContext(RangeScopeContext)?.pendingText ?? null;
}

/** Biểu đồ báo kỳ đang vẽ cho bộ chọn kỳ của cùng `RangeScope`. */
export function useReportPeriod(id: string, bucket: TrendBucket | undefined, days: number): void {
  const report = useContext(RangeScopeContext)?.report;
  useEffect(() => {
    if (!report || bucket === undefined) return;
    report(id, { bucket, days });
    return () => report(id, null);
  }, [report, id, bucket, days]);
}

interface SegmentsProps<T extends string | number> {
  label: string;
  chart: string;
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean }>;
  checked: T | null;
  busy: boolean;
  onChoose: (value: T) => void;
  inCard?: boolean;
  demoState?: DemoState;
  className?: string;
}

/** Nhóm nút chọn một: một điểm Tab, mũi tên đổi và chọn luôn, bỏ qua đoạn không chọn được. */
function Segments<T extends string | number>({ label, chart, options, checked, busy, onChoose, inCard, demoState, className }: SegmentsProps<T>) {
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const enabled = options.flatMap((option, index) => (option.disabled ? [] : [index]));
  const checkedIndex = options.findIndex((option) => option.value === checked);
  const tabStop = checkedIndex >= 0 ? checkedIndex : enabled[0];

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = enabled.indexOf(tabStop ?? -1);
    const moves: Record<string, number> = {
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      Home: 0,
      End: enabled.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined || enabled.length === 0) return;
    event.preventDefault();
    const index = enabled[(next + enabled.length) % enabled.length] as number;
    buttons.current[index]?.focus();
    onChoose((options[index] as { value: T }).value);
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      data-chart={chart}
      data-state="full"
      aria-busy={busy ? true : undefined}
      onKeyDown={onKeyDown}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      className={cn("grid h-11 w-full min-w-0 rounded-md bg-surface-raised", inCard && "rounded-sm", className)}
    >
      {options.map((option, index) => {
        const isChecked = index === checkedIndex;
        return (
          <button
            key={option.value}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isChecked}
            disabled={option.disabled && !isChecked}
            tabIndex={index === tabStop ? 0 : -1}
            data-demo-state={isChecked ? demoState : undefined}
            onClick={() => onChoose(option.value)}
            className={cn("group flex h-11 min-w-0 items-center justify-center rounded-md p-1 text-footnote", focusRingInset)}
          >
            <span
              className={cn(
                "flex h-9 w-full items-center justify-center rounded-sm whitespace-nowrap transition-colors duration-(--duration-instant) motion-reduce:transition-none",
                isChecked
                  ? "bg-action font-semibold text-on-action"
                  : "text-text-muted group-active:bg-surface-pressed group-active:text-text group-disabled:text-text-subtle",
              )}
            >
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const RANGE_OPTIONS = TREND_RANGE_OPTIONS.map((range) => ({ value: range, label: trendRangeLabel(range) }));

export interface RangeSwitchProps {
  /** Khoảng đang xem, trang đọc từ `?khoang=` bằng `parseTrendRange` (mặc định 30). */
  value: TrendRange;
  /** `true` khi đặt trong thẻ (năm đoạn chia 338 / 366); mặc định trên nền trang (370 / 398). */
  inCard?: boolean;
  /** Trạng thái ép cho trang mẫu (`focus` vẽ vòng tiêu điểm lên đoạn đang chọn); màn thật không truyền. */
  demoState?: DemoState;
  className?: string;
}

export function RangeSwitch({ value, inCard = false, demoState, className }: RangeSwitchProps) {
  const scope = useContext(RangeScopeContext);
  const own = useRangeNavigation();
  const { navigate, pendingRange } = scope ?? own;
  const [optimistic, setOptimistic] = useState<{ from: TrendRange; to: TrendRange } | null>(null);
  // Lựa chọn hiện ngay khi bấm; khi trang trả `value` mới thì theo `value`.
  const checked = optimistic && optimistic.from === value ? optimistic.to : value;
  return (
    <Segments
      label="Khoảng thời gian"
      chart="range-picker"
      options={RANGE_OPTIONS}
      checked={checked}
      busy={pendingRange !== null}
      inCard={inCard}
      demoState={demoState}
      className={className}
      onChoose={(range) => {
        if (range === checked) return;
        setOptimistic({ from: value, to: range });
        navigate(range);
      }}
    />
  );
}

export interface BucketSwitchProps {
  range: TrendRange;
  /** Kỳ người dùng đã chọn (`?ky=`); bỏ trống thì hiện kỳ tự chọn. */
  value?: TrendBucket;
}

/**
 * Bộ chọn kỳ gộp, chỉ hiện từ 90 ngày và phải nằm trong `RangeScope`. Bốn đoạn luôn có mặt để không đổi bố cục;
 * kỳ không vẽ được trong khoảng thì tắt. Ở `Tất cả` chỉ biết số ngày khi biểu đồ đầu tiên có dữ liệu.
 */
export function BucketSwitch({ range, value }: BucketSwitchProps) {
  const scope = useContext(RangeScopeContext);
  if (!scope || !hasTrendBuckets(range)) return null;
  const shown = Object.values(scope.shown);
  const days = range === "all" ? Math.max(0, ...shown.map((p) => p.days)) : range;
  // Các thẻ có ngày đầu khác nhau có thể tự chọn kỳ khác nhau: khi đó không đoạn nào được đánh dấu.
  const [first] = shown;
  const agreed = first && shown.every((p) => p.bucket === first.bucket) ? first.bucket : null;
  // `?ky=` không vẽ được ở `Tất cả` thì biểu đồ đã bỏ nó: đánh dấu kỳ đang vẽ, không phải kỳ trên URL.
  const chosen = value && (range !== "all" || !first || trendBucketFits(value, days)) ? value : undefined;
  const checked = chosen ?? autoTrendBucket(range) ?? agreed;
  return (
    <Segments
      label="Gộp theo"
      chart="bucket-picker"
      options={TREND_BUCKETS.map((bucket) => ({
        value: bucket,
        label: TREND_BUCKET_LABELS[bucket],
        disabled: !trendBucketFits(bucket, days),
      }))}
      checked={checked}
      busy={scope.pendingRange !== null}
      onChoose={(bucket) => {
        if (bucket !== checked) scope.navigateBucket(bucket, range);
      }}
    />
  );
}
