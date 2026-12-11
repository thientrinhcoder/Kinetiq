import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/lib/utils";

/*
 * Khung chung cho từng mục của màn giải thích điểm: tiêu đề `h2` gắn với `<section aria-labelledby>`,
 * nội dung trong một thẻ. Chỉ trình bày.
 */

export function ExplainSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  const titleId = `tieu-de-${id}`;
  return (
    <section id={id} aria-labelledby={titleId} className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-3">
      <SectionHeader title={title} titleId={titleId} description={description} />
      <Card className="gap-0 p-0">{children}</Card>
    </section>
  );
}

export interface DefinitionRow {
  label: ReactNode;
  value: ReactNode;
  /** Dòng tổng: chữ đậm, có đường kẻ phía trên. */
  total?: boolean;
}

/** Danh sách nhãn và giá trị hai cột, số căn phải `tabular-nums`. */
export function DefinitionRows({ rows }: { rows: readonly DefinitionRow[] }) {
  return (
    <dl className="flex min-w-0 flex-col">
      {rows.map(({ label, value, total }, index) => (
        <div
          key={index}
          className={cn(
            "flex min-h-touch min-w-0 items-center justify-between gap-3 px-4 py-2.5",
            index > 0 && "border-t border-border",
          )}
        >
          <dt className={cn("min-w-0 text-body", total ? "font-semibold text-text" : "text-text-muted")}>{label}</dt>
          <dd className={cn("shrink-0 text-right font-numeric text-body tabular-nums", total ? "font-semibold text-text" : "text-text")}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Đoạn văn trong thẻ khi mục không có dữ liệu hoặc cần lời dẫn. */
export function ExplainNote({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("px-4 py-3 text-body text-text-muted", className)}>{children}</p>;
}
