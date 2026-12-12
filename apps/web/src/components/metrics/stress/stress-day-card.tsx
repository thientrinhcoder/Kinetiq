import type { ScoreCalibration, StressDay } from "@kinetiq/contracts";
import { DayCurve } from "@/components/charts/day-curve";
import { emptyStressDay, STRESS_EXPLAINER, stressFooterText } from "./stress-format";

export const STRESS_DAY_ID = "can-thang-trong-ngay";
/** Id của `h2` `Căng thẳng`, để `section aria-labelledby` trỏ vào. */
export const STRESS_DAY_TITLE_ID = `${STRESS_DAY_ID}-tieu-de`;

export interface StressDayCardProps {
  /** Căng thẳng của ngày đang xem; `null` khi chưa tính được (hiện trạng thái trống, không bịa số). */
  day: StressDay | null;
  date: string;
  today: string;
  /** Phút hiện tại giờ Việt Nam; biểu đồ chỉ dùng khi `date` là hôm nay. */
  nowMinute: number;
  /** Nền cá nhân của màn, dùng cho ngày trống. */
  calibration: ScoreCalibration;
}

/**
 * Khối 1: đường Căng thẳng 24 giờ, kèm câu giải thích bắt buộc và dòng độ phủ. Hai dòng chữ nằm trong cùng
 * nền với thẻ biểu đồ nên nhìn như một thẻ (thành phần biểu đồ chung không có chỗ cho chữ cuối thẻ).
 */
export function StressDayCard({ day, date, today, nowMinute, calibration }: StressDayCardProps) {
  const empty = day === null || day.avg === null || day.series.length === 0;
  const footer = day && !empty ? stressFooterText(day, date) : null;
  return (
    <div data-slot="stress-day" className="flex min-w-0 flex-col overflow-hidden rounded-lg bg-surface">
      <DayCurve
        kind="stress"
        day={day ?? emptyStressDay(date, calibration)}
        date={date}
        today={today}
        nowMinute={nowMinute}
        headingLevel={2}
        id={STRESS_DAY_ID}
      />
      <div className="-mt-1 flex min-w-0 flex-col gap-2 px-4 pb-4">
        <p className="text-caption text-text-muted">{STRESS_EXPLAINER}</p>
        {/* Giữ chỗ khi ngày trống để thẻ cao bằng thẻ đầy đủ. */}
        <p className="min-h-4 text-caption text-text-subtle">{footer}</p>
      </div>
    </div>
  );
}
