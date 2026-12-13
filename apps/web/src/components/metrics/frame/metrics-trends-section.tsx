import type { TrendRange } from "@kinetiq/contracts";
import type { ReactNode } from "react";
import { RangeScope, RangeSwitch } from "@/components/charts/range-switch";
import { SectionHeader } from "@/components/ui/section-header";

const TRENDS_HEADING_ID = "xu-huong";

export interface MetricsTrendsSectionProps {
  /** Khoảng đang xem, từ `resolveScreenParams`. */
  range: TrendRange;
  /** Các thẻ `TrendChart`, cách nhau `gap-3`; mỗi thẻ dưới màn đầu nên nằm trong `Suspense` riêng. */
  children: ReactNode;
}

/**
 * Mục Xu hướng (docs/design/metrics-sleep.md mục 1.4): một `RangeSwitch` dính khi cuộn cho cả mục, đổi khoảng
 * bằng `router.replace`; các thẻ bên trong cùng `RangeScope` nên cùng `aria-busy` khi đổi khoảng.
 */
export function MetricsTrendsSection({ range, children }: MetricsTrendsSectionProps) {
  return (
    <section data-slot="trends" aria-labelledby={TRENDS_HEADING_ID} className="flex min-w-0 flex-col gap-1">
      <SectionHeader level={2} title="Xu hướng" titleId={TRENDS_HEADING_ID} />
      <RangeScope>
        <div data-slot="range" className="sticky top-(--header-total) z-10 bg-bg py-2">
          <RangeSwitch value={range} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">{children}</div>
      </RangeScope>
    </section>
  );
}
