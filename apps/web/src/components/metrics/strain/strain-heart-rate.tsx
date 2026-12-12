import type { MetricSeries, StrainScreenResponse } from "@kinetiq/contracts";
import { DayCurve } from "@/components/charts/day-curve";
import { activityMinuteRanges, type DayMinuteRange } from "@/lib/metrics/day-ranges";

const HR_SERIES_CODE = "hr.series";

/** Chuỗi nhịp tim trong ngày; thiếu trong phản hồi thì là chuỗi `no_data`, không phải chuỗi toàn 0. */
function heartRateSeries(screen: StrainScreenResponse): MetricSeries {
  return screen.series.find((series) => series.code === HR_SERIES_CODE) ?? { code: HR_SERIES_CODE, status: "no_data", points: [] };
}

export interface StrainHeartRateProps {
  screen: StrainScreenResponse;
  today: string;
  /** Phút hiện tại giờ Việt Nam khi xem hôm nay; thành phần biểu đồ không tự đọc đồng hồ. */
  nowMinute: number;
  /** Giấc ngủ chính của ngày (từ màn Giấc ngủ) để tô dải Ngủ; `null` khi chưa có. */
  sleep: DayMinuteRange | null;
}

/** Khối `Nhịp tim trong ngày` (docs/design/metrics-strain.md mục 1.3): đường 24 giờ kèm dải Ngủ, Vận động, Không đo. */
export function StrainHeartRate({ screen, today, nowMinute, sleep }: StrainHeartRateProps) {
  return (
    <div data-slot="heart-rate" className="min-w-0">
      <DayCurve
        kind="series"
        code={HR_SERIES_CODE}
        series={heartRateSeries(screen)}
        date={screen.date}
        today={today}
        nowMinute={screen.date === today ? nowMinute : undefined}
        sleep={sleep}
        activities={activityMinuteRanges(screen.activities, screen.date)}
      />
    </div>
  );
}
