import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Giấc ngủ" };

export default function SleepPage() {
  return (
    <section aria-labelledby="tieu-de-giac-ngu" className="flex flex-col gap-3">
      <Link
        href="/chi-so"
        className="-ml-2 flex min-h-touch w-fit items-center gap-1 pr-2 text-body text-text-muted"
      >
        <ChevronLeft aria-hidden="true" className="size-5" />
        Chỉ số
      </Link>
      <h1 id="tieu-de-giac-ngu" className="text-title-2">
        Giấc ngủ
      </h1>
      <div className="rounded-lg bg-surface p-4">
        <h2 className="text-headline">Chưa có dữ liệu giấc ngủ</h2>
        <p className="mt-1 text-footnote text-text-muted">
          Sau khi đồng bộ, đây là nơi xem thời lượng ngủ, các giai đoạn ngủ sâu, REM, ngủ nông và
          mức đáp ứng nhu cầu ngủ của từng đêm.
        </p>
      </div>
    </section>
  );
}
