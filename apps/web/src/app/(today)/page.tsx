import type { AdviceWindow, TodayResponse } from "@kinetiq/contracts";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PasskeyAdminBanner } from "@/components/auth/passkey-admin-banner";
import { ActivityList } from "@/components/today/activity-list";
import { AdviceCard } from "@/components/today/advice-card";
import { parseKhungParam } from "@/components/today/advice-logic";
import { DateStepper } from "@/components/today/date-stepper";
import { EnergyCard } from "@/components/today/energy-card";
import { JournalButton } from "@/components/today/journal-button";
import { MetricGrid } from "@/components/today/metric-grid";
import { RecommendationCard } from "@/components/today/recommendation-card";
import { ScoreRow } from "@/components/today/score-row";
import { TodayError } from "@/components/today/today-error";
import { TodaySessionExpired } from "@/components/today/today-session-expired";
import { TodayDayLoading } from "@/components/today/today-skeleton";
import { isApiClientError } from "@/lib/api";
import { type MockScenario, resolveMockScenario } from "@/lib/data-source";
import { loadAiSettings } from "@/lib/today/load-ai-settings";
import { isWindowNotOpenError, loadToday } from "@/lib/today/load-today";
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
  // `?khung=sang|chieu|toi` chọn khung lời khuyên; giá trị lạ về URL không có khung (khung hiện tại).
  const khung = parseKhungParam(params.khung);
  const dayHref = dateHref(date, today, carry);
  if (khung.kind === "invalid") redirect(dayHref);
  const adviceWindow = khung.kind === "ok" ? khung.window : undefined;

  return (
    <section aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-3">
      <DateStepper date={date} today={today} headingId={HEADING_ID} carry={carry} />
      {/* Khoá theo ngày: đổi ngày hiện khung xương ngay, không giữ màn ngày cũ tới khi dữ liệu về. */}
      <Suspense key={date} fallback={<TodayDayLoading date={date} today={today} />}>
        <TodayDay date={date} today={today} scenario={scenario} adviceWindow={adviceWindow} dayHref={dayHref} carry={carry} />
      </Suspense>
    </section>
  );
}

interface TodayDayProps {
  date: string;
  today: string;
  scenario: MockScenario;
  /** Khung lời khuyên chọn bằng `?khung=`; bỏ trống là khung hiện tại. */
  adviceWindow: AdviceWindow | undefined;
  /** URL của ngày đang xem không kèm `khung`, để quay về khi khung chưa tới. */
  dayHref: string;
  carry: Record<string, string> | undefined;
}

/** Phần dữ liệu của một ngày: hàng đồng bộ, banner, các khối 3–7, hoặc khối lỗi thay các khối 3–7. */
async function TodayDay({ date, today, scenario, adviceWindow, dayHref, carry }: TodayDayProps) {
  let data: TodayResponse;
  // Chạy song song với dữ liệu ngày; không bao giờ ném lỗi và có hạn chờ riêng nên không làm hỏng hay treo màn.
  const aiSettingsLoad = date === today ? loadAiSettings({ scenario }) : null;
  try {
    data = await loadToday(date, { scenario, window: adviceWindow });
  } catch (error) {
    // Khung chưa tới (API trả 400): về khung hiện tại, như `?ngay=` tương lai.
    if (adviceWindow && isWindowNotOpenError(error)) redirect(dayHref);
    if (!isApiClientError(error)) throw error;
    // Phiên hết hạn: bộ chặn tuyến đưa về đăng nhập, sau đăng nhập quay lại đúng ngày đang xem.
    if (error.kind === "unauthorized") return <TodaySessionExpired />;
    return (
      <>
        {/* Vẫn cho đồng bộ khi chưa tải được dữ liệu: lần đồng bộ xong sẽ tải lại màn. */}
        <div data-slot="sync">
          <TodaySync scenario={scenario} fallbackLastSucceededAt={null} />
        </div>
        <PasskeyAdminBanner />
        <TodayError message={error.userMessage} />
      </>
    );
  }

  const aiSettings = data.advice ? await aiSettingsLoad : null;

  return (
    <>
      {/* Dòng "Cập nhật lúc …" thuộc nút đồng bộ (docs/design/sync-button.md): màn chỉ có một mốc thời gian. */}
      <div data-slot="sync">
        <TodaySync scenario={scenario} fallbackLastSucceededAt={data.updatedAt} />
      </div>
      <PasskeyAdminBanner />
      <ScoreRow date={date} today={data} />
      {/* Thẻ theo khung giờ khi API có `advice`; API cũ hoặc chưa dựng được thì giữ thẻ cũ. */}
      {data.advice ? (
        <AdviceCard
          advice={data.advice}
          data={data}
          viewedDate={date}
          today={today}
          keep={carry}
          aiSettings={aiSettings}
          scenario={scenario}
        />
      ) : (
        <RecommendationCard data={data} heading={recommendationHeading(date, today)} />
      )}
      <EnergyCard energy={data.kinetiqEnergy} date={date} today={today} />
      <MetricGrid metrics={data.metrics} calibration={data.calibration} />
      <ActivityList activities={data.activities} isToday={date === today} />
      <JournalButton />
    </>
  );
}
