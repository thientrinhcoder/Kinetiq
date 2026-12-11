import type { TodayResponse } from "@kinetiq/contracts";
import { redirect } from "next/navigation";
import { PasskeyAdminBanner } from "@/components/auth/passkey-admin-banner";
import { ActivityList } from "@/components/today/activity-list";
import { DateStepper } from "@/components/today/date-stepper";
import { JournalButton } from "@/components/today/journal-button";
import { MetricGrid } from "@/components/today/metric-grid";
import { RecommendationCard } from "@/components/today/recommendation-card";
import { ScoreRow } from "@/components/today/score-row";
import { TodayError } from "@/components/today/today-error";
import { isApiClientError } from "@/lib/api";
import { signInHref } from "@/lib/auth/route-guard";
import { resolveMockScenario } from "@/lib/data-source";
import { loadToday } from "@/lib/today/load-today";
import { currentVnDate, dateHref, parseViewedDate, recommendationHeading } from "@/lib/today/today-date";
import { TodaySync } from "../today-sync";

const HEADING_ID = "tieu-de-hom-nay";

export default async function TodayPage({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  // `?kich-ban=learning` chọn kịch bản dữ liệu mẫu; chế độ api bỏ qua tham số này.
  const rawScenario = params["kich-ban"];
  const scenario = resolveMockScenario(rawScenario);
  const carry = typeof rawScenario === "string" && rawScenario === scenario ? { "kich-ban": scenario } : undefined;

  const today = currentVnDate();
  const viewed = parseViewedDate(params.ngay, today);
  // Ngày tương lai hoặc sai dạng: về hôm nay trước khi gọi dữ liệu.
  if (viewed.kind === "redirect") redirect(dateHref(today, today, carry));
  const { date } = viewed;

  let data: TodayResponse;
  try {
    data = await loadToday(date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    // Phiên hết hạn: về đăng nhập, sau đăng nhập quay lại đúng ngày đang xem.
    if (error.kind === "unauthorized") redirect(signInHref(dateHref(date, today, carry), "expired"));
    return (
      <section aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-3">
        <DateStepper date={date} today={today} headingId={HEADING_ID} carry={carry} />
        {/* Vẫn cho đồng bộ khi chưa tải được dữ liệu: lần đồng bộ xong sẽ tải lại màn. */}
        <div data-slot="sync">
          <TodaySync scenario={scenario} fallbackLastSucceededAt={null} />
        </div>
        <PasskeyAdminBanner />
        <TodayError message={error.userMessage} />
      </section>
    );
  }

  return (
    <section aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-3">
      <DateStepper date={date} today={today} headingId={HEADING_ID} carry={carry} />
      {/* Dòng "Cập nhật lúc …" thuộc nút đồng bộ (docs/design/sync-button.md): màn chỉ có một mốc thời gian. */}
      <div data-slot="sync">
        <TodaySync scenario={scenario} fallbackLastSucceededAt={data.updatedAt} />
      </div>
      <PasskeyAdminBanner />
      <ScoreRow date={date} today={data} />
      <RecommendationCard data={data} heading={recommendationHeading(date, today)} />
      <MetricGrid metrics={data.metrics} calibration={data.calibration} />
      <ActivityList activities={data.activities} isToday={date === today} />
      <JournalButton />
    </section>
  );
}
