import type { RecoveryScreenResponse } from "@kinetiq/contracts";
import { DayCurve } from "@/components/charts/day-curve";
import { SectionHeader } from "@/components/ui/section-header";
import { numberOf } from "@/lib/metrics/metric-display";
import { nightWindow } from "./recovery-model";

const HEADING_ID = "dem-qua-tieu-de";

export interface RecoveryNightProps {
  screen: RecoveryScreenResponse;
  /** Ngày đang xem `YYYY-MM-DD`. */
  date: string;
  /** Hôm nay giờ Việt Nam, từ server. */
  today: string;
  /** Phút hiện tại giờ Việt Nam khi `date` là hôm nay; truyền từ server. */
  nowMinute?: number;
}

/**
 * Mục `Đêm qua` (docs/design/metrics-recovery.md mục 4): HRV trong đêm trên trục theo khoảng ngủ thật của
 * chuỗi, và SpO2 theo giờ cả ngày. Chuỗi trống hiện trạng thái trống cùng chiều cao, không vẽ 0.
 */
export function RecoveryNight({ screen, date, today, nowMinute }: RecoveryNightProps) {
  const hrv = screen.series.find((series) => series.code === "hrv.night_series") ?? null;
  const spo2 = screen.series.find((series) => series.code === "spo2.hourly") ?? null;
  const window = hrv ? nightWindow(hrv.points) : null;
  return (
    <section data-slot="night" aria-labelledby={HEADING_ID} className="flex min-w-0 flex-col gap-2">
      <SectionHeader level={2} title="Đêm qua" titleId={HEADING_ID} />
      <div className="flex min-w-0 flex-col gap-3">
        <DayCurve
          kind="series"
          code="hrv.night_series"
          series={hrv}
          window={window ?? undefined}
          date={date}
          today={today}
          nowMinute={nowMinute}
          readoutStats={{ avg: numberOf(screen.metrics, "hrv.night_avg"), min: null }}
        />
        <DayCurve
          kind="series"
          code="spo2.hourly"
          series={spo2}
          date={date}
          today={today}
          nowMinute={nowMinute}
          readoutStats={{ avg: numberOf(screen.metrics, "spo2.day_avg"), min: numberOf(screen.metrics, "spo2.day_min") }}
        />
      </div>
    </section>
  );
}
