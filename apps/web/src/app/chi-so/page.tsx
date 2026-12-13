import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Chỉ số" };

const UPCOMING_METRICS = ["Biến thiên nhịp tim (HRV)", "Nhịp tim nghỉ"];

export default function MetricsPage() {
  return (
    <section aria-labelledby="tieu-de-chi-so" className="flex flex-col gap-3">
      <h1 id="tieu-de-chi-so" className="text-title-2">
        Chỉ số
      </h1>
      <p className="text-footnote text-text-muted">
        Xu hướng từng chỉ số theo ngày, tuần và tháng so với mức nền của bạn.
      </p>
      <ul className="flex flex-col gap-3">
        <li>
          <Link
            href="/chi-so/giac-ngu"
            className="flex min-h-touch items-center justify-between gap-3 rounded-lg bg-surface p-4 active:bg-surface-pressed"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-headline">Giấc ngủ</span>
              <span className="text-footnote text-text-muted">Thời lượng, giai đoạn và nhu cầu ngủ</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
          </Link>
        </li>
        <li>
          <Link
            href="/chi-so/cang-thang"
            className="flex min-h-touch items-center justify-between gap-3 rounded-lg bg-surface p-4 active:bg-surface-pressed"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-headline">Căng thẳng</span>
              <span className="text-footnote text-text-muted">Ước tính từ nhịp tim, theo ngày</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
          </Link>
        </li>
        <li>
          <Link
            href="/chi-so/tap-luyen"
            className="flex min-h-touch items-center justify-between gap-3 rounded-lg bg-surface p-4 active:bg-surface-pressed"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-headline">Tập luyện</span>
              <span className="text-footnote text-text-muted">Trạng thái, tải tập và xu hướng thể lực</span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
          </Link>
        </li>
        {UPCOMING_METRICS.map((name) => (
          <li key={name} className="flex items-center justify-between gap-3 rounded-lg bg-surface p-4">
            <span className="min-w-0 text-headline">{name}</span>
            <span className="shrink-0 text-footnote text-text-subtle">Sắp có</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
