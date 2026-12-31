import type { StressScreenResponse } from "@kinetiq/contracts";
import type { TrendBucket, TrendRange } from "@kinetiq/contracts";
import { MetricsScreenError, MetricsScreenSessionExpired, ScrollToHash } from "@/components/metrics/frame";
import { isApiClientError } from "@/lib/api";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricsScreen } from "@/lib/metrics/load-metrics";
import { EnergyDayCard, ENERGY_DAY_TITLE_ID } from "./energy-day-card";
import { EnergyEventsCard } from "./energy-events-card";
import { EnergyVendorCard } from "./energy-vendor-card";
import { StressDayCard, STRESS_DAY_TITLE_ID } from "./stress-day-card";
import { vendorSeriesPoints } from "./stress-format";
import { StressTrends } from "./stress-trends";
import { StressVendorCard } from "./stress-vendor-card";

export interface StressScreenBodyProps {
  date: string;
  today: string;
  /** Phút hiện tại giờ Việt Nam, do trang server đọc. */
  nowMinute: number;
  range: TrendRange;
  /** Kỳ gộp người dùng chọn; bỏ trống là tự chọn theo khoảng. */
  bucket?: TrendBucket;
  scenario: MockScenario;
}

/** Phần dữ liệu của màn: nạp `GET /api/metrics/stress`, rồi dựng sáu khối theo thứ tự của thiết kế. */
export async function StressScreenBody({ date, today, nowMinute, range, bucket, scenario }: StressScreenBodyProps) {
  let data: StressScreenResponse;
  try {
    data = await loadMetricsScreen("stress", date, { scenario });
  } catch (error) {
    if (!isApiClientError(error)) throw error;
    if (error.kind === "unauthorized") return <MetricsScreenSessionExpired />;
    return <MetricsScreenError message={error.userMessage} />;
  }

  return (
    <>
      <ScrollToHash />
      <section aria-labelledby={STRESS_DAY_TITLE_ID} className="flex min-w-0 flex-col gap-3">
        <StressDayCard day={data.stressDay} date={date} today={today} nowMinute={nowMinute} calibration={data.calibration} />
        <StressVendorCard metrics={data.metrics} />
      </section>
      {/* Neo `#nang-luong` của thẻ Năng lượng trên Hôm nay; chừa chỗ cho đầu trang khi cuộn tới. */}
      <section id="nang-luong" aria-labelledby={ENERGY_DAY_TITLE_ID} className="flex min-w-0 scroll-mt-(--header-total) flex-col gap-3">
        <EnergyDayCard
          day={data.energyDay}
          vendorSeries={vendorSeriesPoints(data.series)}
          date={date}
          today={today}
          nowMinute={nowMinute}
        />
        <EnergyVendorCard day={data.energyDay} metrics={data.metrics} date={date} today={today} />
        <EnergyEventsCard events={data.bodyBatteryEvents} date={date} />
      </section>
      <StressTrends range={range} bucket={bucket} date={date} today={today} scenario={scenario} calibration={data.calibration} />
    </>
  );
}
