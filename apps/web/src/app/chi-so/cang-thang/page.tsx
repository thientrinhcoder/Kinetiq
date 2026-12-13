import type { StressDay } from "@kinetiq/contracts";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { StressDayView } from "@/components/stress/stress-day-view";
import { StressSkeleton } from "@/components/stress/stress-skeleton";
import { DateStepper } from "@/components/today/date-stepper";
import { TodayError } from "@/components/today/today-error";
import { TodaySessionExpired } from "@/components/today/today-session-expired";
import { isApiClientError } from "@/lib/api";
import { loadStressDay } from "@/lib/stress/load-stress-day";
import { STRESS_PATH, stressDateHref } from "@/lib/stress/stress-route";
import { currentVnDate, parseViewedDate } from "@/lib/today/today-date";

export const metadata: Metadata = { title: "Căng thẳng" };

const DATE_HEADING_ID = "tieu-de-ngay-cang-thang";

// Màn Căng thẳng `/chi-so/cang-thang?ngay=2026-12-05`, lấy số từ `GET /api/stress/:date`. Chọn ngày bằng `?ngay=`
// như màn Hôm nay; ngày tương lai hoặc sai dạng về hôm nay.
export default async function StressPage({ searchParams }: PageProps<"/chi-so/cang-thang">) {
  const params = await searchParams;
  const today = currentVnDate();
  const viewed = parseViewedDate(params.ngay, today);
  if (viewed.kind === "redirect") redirect(STRESS_PATH);
  const { date } = viewed;

  return (
    <section aria-labelledby="tieu-de-cang-thang" className="flex min-w-0 flex-col gap-3">
      <Link href="/chi-so" className="-ml-2 flex min-h-touch w-fit items-center gap-1 pr-2 text-body text-text-muted">
        <ChevronLeft aria-hidden="true" className="size-5" />
        Chỉ số
      </Link>
      <h1 id="tieu-de-cang-thang" className="text-title-2">
        Căng thẳng
      </h1>
      <DateStepper
        date={date}
        today={today}
        headingId={DATE_HEADING_ID}
        heading="h2"
        hrefFor={(target) => stressDateHref(target, today)}
      />
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay, không giữ nội dung ngày cũ tới khi dữ liệu về. */}
      <Suspense key={date} fallback={<StressSkeleton />}>
        <StressDayContent date={date} />
      </Suspense>
    </section>
  );
}

async function StressDayContent({ date }: { date: string }) {
  let day: StressDay;
  try {
    day = await loadStressDay(date);
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    // Phiên hết hạn: bộ chặn tuyến đưa về đăng nhập, sau đăng nhập quay lại đúng ngày đang xem.
    if (error.kind === "unauthorized") return <TodaySessionExpired />;
    return <TodayError message={error.userMessage} />;
  }
  return <StressDayView day={day} />;
}
