import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resolveScreenParams, screenHref, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Chỉ số" };

const PATHNAME = "/chi-so";

/** Sáu màn chi tiết theo thứ tự của tab Chỉ số. */
const SCREENS = [
  { href: "/chi-so/giac-ngu", title: "Giấc ngủ", summary: "Thời lượng, giai đoạn và nhu cầu ngủ" },
  { href: "/chi-so/strain", title: "Strain", summary: "Mức gắng sức, buổi tập và vùng nhịp tim" },
  { href: "/chi-so/hoi-phuc", title: "Hồi phục", summary: "HRV, nhịp tim nghỉ và cảnh báo lệch nền" },
  { href: "/chi-so/stress", title: "Căng thẳng", summary: "Căng thẳng và Năng lượng trong ngày" },
  { href: "/chi-so/the-luc", title: "Thể lực", summary: "VO2 max, tuổi thể lực và vùng nhịp tim" },
  { href: "/chi-so/sinh-hoat", title: "Sinh hoạt và cơ thể", summary: "Bước chân, cân nặng và thành phần cơ thể" },
] as const;

export default async function MetricsPage({ searchParams }: PageProps<"/chi-so">) {
  const today = vnNow().date;
  // Liên kết từ màn chi tiết quay về đây mang `?ngay=` và `?khoang=`; sai dạng hoặc ở tương lai thì về trang gốc.
  const params = resolveScreenParams(PATHNAME, await searchParams, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range } = params;

  return (
    <section aria-labelledby="tieu-de-chi-so" className="flex flex-col gap-3">
      <h1 id="tieu-de-chi-so" className="text-title-2">
        Chỉ số
      </h1>
      <p className="text-footnote text-text-muted">
        Xu hướng từng chỉ số theo ngày, tuần và tháng so với mức nền của bạn.
      </p>
      <ul className="flex flex-col gap-3">
        {SCREENS.map((screen) => (
          <li key={screen.href}>
            <Link
              href={screenHref(screen.href, { date, today, range })}
              className="flex min-h-touch items-center justify-between gap-3 rounded-lg bg-surface p-4 active:bg-surface-pressed"
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-headline">{screen.title}</span>
                <span className="text-footnote text-text-muted">{screen.summary}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
