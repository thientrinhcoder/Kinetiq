import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Một mẫu trong trang trưng bày: thành phần ở trên, chú thích trạng thái ở dưới. */
export function Specimen({ caption, children, className }: { caption: string; children: ReactNode; className?: string }) {
  return (
    <figure className={cn("flex min-w-0 flex-col items-start gap-2", className)}>
      <div className="flex min-h-12 w-full min-w-0 items-center">{children}</div>
      <figcaption className="text-caption text-text-subtle">{caption}</figcaption>
    </figure>
  );
}

/** Lưới hai cột cho các mẫu; co về một cột không bao giờ vượt chiều rộng màn. */
export function SpecimenGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid min-w-0 grid-cols-2 gap-x-3 gap-y-5", className)}>{children}</div>;
}

/** Mục của trang trưng bày, có số thứ tự và tiêu đề neo. */
export function ShowcaseSection({
  id,
  index,
  title,
  description,
  children,
}: {
  id: string;
  index: string;
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-tieu-de`} id={id} className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-1 border-t border-border pt-6">
        <span className="font-numeric text-caption text-text-subtle tabular-nums">{index}</span>
        <h2 id={`${id}-tieu-de`} className="text-title-3 text-text">
          {title}
        </h2>
        <p className="text-footnote text-text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}
