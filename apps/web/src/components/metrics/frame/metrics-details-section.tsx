import { useId, type ReactNode } from "react";
import { SectionHeader } from "@/components/ui/section-header";

export interface MetricsDetailsSectionProps {
  /** Tên nhóm, ví dụ `Chi tiết giấc ngủ`; là `h2`. */
  title: string;
  /** Thường là `ListGroup` các `ListRow` tĩnh (docs/design/metrics-sleep.md mục 1.5). */
  children: ReactNode;
}

/** Một nhóm của danh sách chi tiết: `section aria-labelledby` + `SectionHeader` cấp 2 + nội dung. */
export function MetricsDetailsSection({ title, children }: MetricsDetailsSectionProps) {
  const titleId = useId();
  return (
    <section data-slot="details" aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
      <SectionHeader level={2} title={title} titleId={titleId} />
      {children}
    </section>
  );
}
