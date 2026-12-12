"use client";

import { TREND_RANGES, type TrendRange } from "@kinetiq/contracts";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useRef, useState, useTransition, type KeyboardEvent, type ReactNode } from "react";
import { focusRingInset, type DemoState } from "@/components/ui/interaction";
import { TREND_RANGE_PARAM, trendRangeLabel } from "@/lib/metrics/trend-range";
import { cn } from "@/lib/utils";

/*
 * Bộ chọn `7 ngày | 30 ngày | 90 ngày` (docs/design/charts.md §3). Chọn khoảng ghi `?khoang=` lên URL bằng
 * `router.replace` (không cuộn, không thêm lịch sử) để quay lại màn không mất lựa chọn; trang server đọc
 * lại tham số và tải dữ liệu mới. Trong lúc chờ, biểu đồ cũ giữ nguyên và biểu đồ trong cùng `RangeScope`
 * đặt `aria-busy`.
 */

interface RangeScopeValue {
  /** Khoảng đang chờ dữ liệu; `null` khi không chờ. */
  pendingRange: TrendRange | null;
  /** Đổi khoảng trên URL trong một transition. */
  navigate: (range: TrendRange) => void;
}

const RangeScopeContext = createContext<RangeScopeValue | null>(null);

function useRangeNavigation(): RangeScopeValue {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [target, setTarget] = useState<TrendRange | null>(null);
  const navigate = (range: TrendRange) => {
    // Đọc query lúc bấm (không dùng `useSearchParams`) để trang tĩnh không cần ranh giới Suspense.
    const params = new URLSearchParams(window.location.search);
    params.set(TREND_RANGE_PARAM, String(range));
    setTarget(range);
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  };
  return { pendingRange: isPending ? target : null, navigate };
}

/**
 * Bọc một mục "Xu hướng": bộ chọn và các biểu đồ bên trong dùng chung trạng thái chờ, để mọi biểu đồ
 * cùng `aria-busy` khi đổi khoảng. Không có `RangeScope` thì bộ chọn tự đổi URL.
 */
export function RangeScope({ children }: { children: ReactNode }) {
  const value = useRangeNavigation();
  return <RangeScopeContext.Provider value={value}>{children}</RangeScopeContext.Provider>;
}

/** Khoảng đang chờ của `RangeScope` gần nhất; ngoài `RangeScope` luôn `null`. */
export function usePendingRange(): TrendRange | null {
  return useContext(RangeScopeContext)?.pendingRange ?? null;
}

export interface RangeSwitchProps {
  /** Khoảng đang xem, trang đọc từ `?khoang=` bằng `parseTrendRange` (mặc định 30). */
  value: TrendRange;
  /** `true` khi đặt trong thẻ (đoạn 112,7 / 122); mặc định trên nền trang (123,3 / 132,7). */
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
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  const choose = (range: TrendRange, focus = false) => {
    if (focus) buttons.current[TREND_RANGES.indexOf(range)]?.focus();
    if (range === checked) return;
    setOptimistic({ from: value, to: range });
    navigate(range);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = TREND_RANGES.indexOf(checked);
    const moves: Record<string, number> = {
      ArrowLeft: index - 1,
      ArrowUp: index - 1,
      ArrowRight: index + 1,
      ArrowDown: index + 1,
      Home: 0,
      End: TREND_RANGES.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const range = TREND_RANGES[(next + TREND_RANGES.length) % TREND_RANGES.length] as TrendRange;
    choose(range, true);
  };

  return (
    <div
      role="radiogroup"
      aria-label="Khoảng thời gian"
      data-chart="range-picker"
      data-state="full"
      aria-busy={pendingRange !== null ? true : undefined}
      onKeyDown={onKeyDown}
      className={cn("grid h-11 w-full min-w-0 grid-cols-3 rounded-md bg-surface-raised", inCard && "rounded-sm", className)}
    >
      {TREND_RANGES.map((range, index) => {
        const isChecked = range === checked;
        return (
          <button
            key={range}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={isChecked}
            tabIndex={isChecked ? 0 : -1}
            data-demo-state={isChecked ? demoState : undefined}
            onClick={() => choose(range)}
            className={cn(
              "group flex h-11 min-w-0 items-center justify-center rounded-md p-1 text-footnote",
              focusRingInset,
            )}
          >
            <span
              className={cn(
                "flex h-9 w-full items-center justify-center rounded-sm transition-colors duration-(--duration-instant) motion-reduce:transition-none",
                isChecked
                  ? "bg-action font-semibold text-on-action"
                  : "text-text-muted group-active:bg-surface-pressed group-active:text-text",
              )}
            >
              {trendRangeLabel(range)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
