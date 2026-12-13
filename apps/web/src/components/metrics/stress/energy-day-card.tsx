import type { EnergyDay, IntradaySeries } from "@kinetiq/contracts";
import { DayCurve } from "@/components/charts/day-curve";
import { emptyEnergyDay, updatedAtText } from "./stress-format";

export const ENERGY_DAY_ID = "nang-luong-trong-ngay";
/** Id của `h2` `Năng lượng`, để `section aria-labelledby` trỏ vào. */
export const ENERGY_DAY_TITLE_ID = `${ENERGY_DAY_ID}-tieu-de`;

export interface EnergyDayCardProps {
  /** Năng lượng của ngày đang xem; `null` khi chưa tính được. */
  day: EnergyDay | null;
  /** Body Battery (Garmin) trong ngày để đối chiếu; `null` khi không có. */
  vendorSeries: IntradaySeries | null;
  date: string;
  today: string;
  nowMinute: number;
}

/**
 * Khối 3: đường Năng lượng trong ngày. `Cập nhật lúc …` đứng ở chân thẻ vì số liệu chỉ tới lần đồng bộ gần nhất.
 */
export function EnergyDayCard({ day, vendorSeries, date, today, nowMinute }: EnergyDayCardProps) {
  const empty = day === null || day.current === null || day.series.length === 0;
  const updated = day && !empty ? updatedAtText(day.updatedAt, date) : null;
  return (
    <div data-slot="energy-day" className="min-w-0">
      <DayCurve
        kind="energy"
        day={day ?? emptyEnergyDay(date)}
        vendorSeries={vendorSeries}
        date={date}
        today={today}
        nowMinute={nowMinute}
        headingLevel={2}
        id={ENERGY_DAY_ID}
        footer={<p className="min-h-4 text-caption text-text-subtle">{updated}</p>}
      />
    </div>
  );
}
