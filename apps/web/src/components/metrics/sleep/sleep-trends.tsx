import type { ScoreCalibration, TrendRange } from "@kinetiq/contracts";
import { TrendChart } from "@/components/charts/trend-chart";
import type { MockScenario } from "@/lib/data-source";
import { loadMetricTrends } from "@/lib/metrics/load-metrics";
import { SLEEP_TREND_METRICS } from "./sleep-details";

interface SleepTrendCardsProps {
  date: string;
  today: string;
  range: TrendRange;
  calibration: ScoreCalibration;
  scenario?: MockScenario;
}

/** Sáu thẻ xu hướng cùng một khoảng, kết thúc ở ngày đang xem; một chỉ số lỗi thì chỉ thẻ đó báo lỗi. */
export async function SleepTrendCards({ date, today, range, calibration, scenario }: SleepTrendCardsProps) {
  const results = await loadMetricTrends({ metrics: SLEEP_TREND_METRICS, range, end: date }, { scenario });
  return (
    <>
      {results.map((result) =>
        result.ok ? (
          <TrendChart key={result.metric} metric={result.metric} trend={result.trend} calibration={calibration} today={today} />
        ) : (
          <TrendChart key={result.metric} metric={result.metric} trend={null} error today={today} />
        ),
      )}
    </>
  );
}

/** Khung xương đúng chiều cao từng thẻ trong lúc xu hướng về. */
export function SleepTrendCardsFallback({ today, calibration }: Pick<SleepTrendCardsProps, "today" | "calibration">) {
  return (
    <>
      {SLEEP_TREND_METRICS.map((metric) => (
        <TrendChart key={metric} metric={metric} trend={null} calibration={calibration} today={today} />
      ))}
    </>
  );
}
