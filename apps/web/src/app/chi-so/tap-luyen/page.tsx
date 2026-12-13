import type { ReadinessDay, TrainingStatusDay } from "@kinetiq/contracts";
import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ReadinessCard } from "@/components/readiness/readiness-card";
import { ReadinessSkeleton } from "@/components/readiness/readiness-skeleton";
import { TrainingDayView } from "@/components/training/training-day-view";
import { TrainingSkeleton } from "@/components/training/training-skeleton";
import { DateStepper } from "@/components/today/date-stepper";
import { TodayError } from "@/components/today/today-error";
import { TodaySessionExpired } from "@/components/today/today-session-expired";
import { isApiClientError } from "@/lib/api";
import { loadReadinessDay } from "@/lib/readiness/load-readiness-day";
import { loadTrainingStatusDay } from "@/lib/training/load-training-status-day";
import { TRAINING_PATH, trainingDateHref } from "@/lib/training/training-route";
import { currentVnDate, parseViewedDate } from "@/lib/today/today-date";

export const metadata: Metadata = { title: "Tập luyện" };

const DATE_HEADING_ID = "tieu-de-ngay-tap-luyen";

// Màn Tập luyện `/chi-so/tap-luyen?ngay=2026-12-08`: thẻ Sẵn sàng tập ở đầu (`GET /api/readiness/:date`), rồi nhãn từ
// `GET /api/training-status/:date`. Chọn ngày bằng
// `?ngay=` như màn Hôm nay; ngày tương lai hoặc sai dạng về hôm nay.
export default async function TrainingPage({ searchParams }: PageProps<"/chi-so/tap-luyen">) {
  const params = await searchParams;
  const today = currentVnDate();
  const viewed = parseViewedDate(params.ngay, today);
  if (viewed.kind === "redirect") redirect(TRAINING_PATH);
  const { date } = viewed;

  return (
    <section aria-labelledby="tieu-de-tap-luyen" className="flex min-w-0 flex-col gap-3">
      <Link href="/chi-so" className="-ml-2 flex min-h-touch w-fit items-center gap-1 pr-2 text-body text-text-muted">
        <ChevronLeft aria-hidden="true" className="size-5" />
        Chỉ số
      </Link>
      <h1 id="tieu-de-tap-luyen" className="text-title-2">
        Tập luyện
      </h1>
      <DateStepper
        date={date}
        today={today}
        headingId={DATE_HEADING_ID}
        heading="h2"
        hrefFor={(target) => trainingDateHref(target, today)}
      />
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay, không giữ nội dung ngày cũ tới khi dữ liệu về. */}
      <Suspense key={`san-sang-${date}`} fallback={<ReadinessSkeleton />}>
        <ReadinessContent date={date} />
      </Suspense>
      <Suspense key={date} fallback={<TrainingSkeleton />}>
        <TrainingDayContent date={date} />
      </Suspense>
    </section>
  );
}

async function ReadinessContent({ date }: { date: string }) {
  let day: ReadinessDay;
  try {
    day = await loadReadinessDay(date);
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    // Phiên hết hạn: khối Trạng thái bên dưới đã hiện thông báo đăng nhập lại, không lặp ở đây.
    if (error.kind === "unauthorized") return null;
    return <TodayError message={error.userMessage} />;
  }
  return <ReadinessCard day={day} />;
}

async function TrainingDayContent({ date }: { date: string }) {
  let day: TrainingStatusDay;
  try {
    day = await loadTrainingStatusDay(date);
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    // Phiên hết hạn: bộ chặn tuyến đưa về đăng nhập, sau đăng nhập quay lại đúng ngày đang xem.
    if (error.kind === "unauthorized") return <TodaySessionExpired />;
    return <TodayError message={error.userMessage} />;
  }
  return <TrainingDayView day={day} />;
}
