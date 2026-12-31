import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import type { ReactNode } from "react";
import { BucketSwitch, RangeScope, RangeSwitch } from "@/components/charts/range-switch";

export interface RangeScopeSectionProps {
  /** Khoảng đang xem, từ `resolveScreenParams`. */
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  /** Các khối có biểu đồ xu hướng; mọi biểu đồ bên trong cùng `aria-busy` khi đổi khoảng. */
  children: ReactNode;
}

/**
 * Bộ chọn khoảng dính cho màn mà biểu đồ nằm rải trong nhiều khối (Thể lực, Sinh hoạt): một `RangeSwitch`
 * cho cả màn ngay dưới hàng tiêu đề, đổi khoảng bằng `router.replace` (docs/design/metrics-sleep.md mục 1.4).
 * Không tự thêm vỏ bọc: các khối con là phần tử của khung màn, nên bộ chọn dính suốt màn.
 */
export function RangeScopeSection({ range, bucket, children }: RangeScopeSectionProps) {
  return (
    <RangeScope>
      <div data-slot="range" className="sticky top-(--header-total) z-10 -my-1 bg-bg py-2">
        <RangeSwitch value={range} />
      </div>
      <BucketSwitch range={range} value={bucket} />
      {children}
    </RangeScope>
  );
}
