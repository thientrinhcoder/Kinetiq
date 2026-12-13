import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ComponentType } from "react";
import {
  BodyOverview,
  FitnessOverview,
  type OverviewSummaryProps,
  RecoveryOverview,
  SleepOverview,
  StrainOverview,
  StressOverview,
} from "@/components/metrics/overview/overview-summaries";
import { formatDayMonth } from "@/components/charts/chart-geometry";
import { LoadingState } from "@/components/states/loading-state";
import { Skeleton } from "@/components/ui/skeleton";
import { resolveMockScenario } from "@/lib/data-source";
import { resolveScreenParams, screenHref, vnNow } from "@/lib/metrics";

export const metadata: Metadata = { title: "Chỉ số" };

const PATHNAME = "/chi-so";

/** Sáu màn chi tiết theo thứ tự của tab Chỉ số, mỗi màn kèm thẻ tóm tắt của ngày đang xem. */
const SCREENS: ReadonlyArray<{ slug: string; title: string; Summary: ComponentType<OverviewSummaryProps> }> = [
  { slug: "giac-ngu", title: "Giấc ngủ", Summary: SleepOverview },
  { slug: "strain", title: "Strain", Summary: StrainOverview },
  { slug: "hoi-phuc", title: "Hồi phục", Summary: RecoveryOverview },
  { slug: "stress", title: "Căng thẳng", Summary: StressOverview },
  { slug: "the-luc", title: "Thể lực", Summary: FitnessOverview },
  { slug: "sinh-hoat", title: "Sinh hoạt và cơ thể", Summary: BodyOverview },
];

export default async function MetricsPage({ searchParams }: PageProps<"/chi-so">) {
  const today = vnNow().date;
  const query = await searchParams;
  // Liên kết từ màn chi tiết quay về đây mang `?ngay=` và `?khoang=`; sai dạng hoặc ở tương lai thì về trang gốc.
  const params = resolveScreenParams(PATHNAME, query, today);
  if (params.kind === "redirect") redirect(params.href);
  const { date, range } = params;
  const scenario = resolveMockScenario(query["kich-ban"]);
  const dayText = date === today ? "hôm nay" : `ngày ${formatDayMonth(date)}`;

  return (
    <section aria-labelledby="tieu-de-chi-so" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 id="tieu-de-chi-so" className="text-title-2">
          Chỉ số
        </h1>
        <p className="text-footnote text-text-muted">
          Tóm tắt {dayText}. Chạm tên chỉ số để xem xu hướng và chi tiết.
        </p>
      </div>
      {SCREENS.map(({ slug, title, Summary }) => {
        const titleId = `chi-so-${slug}`;
        return (
          <section key={slug} data-slot={`overview-${slug}`} aria-labelledby={titleId} className="flex min-w-0 flex-col gap-2">
            <h2 id={titleId}>
              <Link
                href={screenHref(`/chi-so/${slug}`, { date, today, range })}
                className="-mx-2 flex min-h-touch items-center justify-between gap-3 rounded-md px-2 active:bg-surface-pressed"
              >
                <span className="text-title-3 text-text">{title}</span>
                <span className="flex shrink-0 items-center gap-0.5 text-footnote text-text-muted">
                  Chi tiết
                  <ChevronRight aria-hidden="true" className="size-5" />
                </span>
              </Link>
            </h2>
            <Suspense
              key={date}
              fallback={
                <LoadingState title={`Đang tải ${title}…`}>
                  <Skeleton shape="block" className="h-40" />
                </LoadingState>
              }
            >
              <Summary date={date} scenario={scenario} />
            </Suspense>
          </section>
        );
      })}
    </section>
  );
}
