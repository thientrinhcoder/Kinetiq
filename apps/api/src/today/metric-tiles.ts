import { BASELINE_DAYS_REQUIRED, METRIC_TILE_KEYS, type MetricTile, type MetricTileKey } from "@kinetiq/contracts";
import { DATA_WINDOW_DAYS } from "../scores/score-day.js";
import { shiftDate } from "./today-date.js";

/** Số đo theo ngày của người dùng (`daily_metrics`). */
export interface DailyMetricRow {
  date: string;
  hrvNightMs: number | null;
  restingHrBpm: number | null;
  steps: number | null;
  /** Stress trung bình ngày 0–100 và nhãn mức của Garmin (`daily-summaries: stress.avgLevel`, `stress.qualifier`). */
  stressAvg: number | null;
  stressQualifier: string | null;
  /** Calo tiêu hao cả ngày và phần vận động, kcal. */
  caloriesTotal: number | null;
  caloriesActive: number | null;
  /** Nhịp tim thấp nhất và cao nhất trong ngày, bpm. */
  minHrBpm: number | null;
  maxHrBpm: number | null;
  /** Phút cường độ vừa và mạnh của ngày, và mục tiêu tuần của Garmin. */
  intensityMinutesModerate: number | null;
  intensityMinutesVigorous: number | null;
  intensityMinutesGoal: number | null;
}

/** Giấc ngủ chính của đêm (`sleeps`). */
export interface SleepRow {
  date: string;
  asleepSeconds: number;
  respirationBrpm: number | null;
}

/** VO2 max gần nhất không muộn hơn ngày xem (`daily_vo2max`), ml/kg/phút; `date` là ngày Garmin ước lượng. */
export interface Vo2MaxReading {
  date: string;
  value: number;
}

/** Tuổi thể lực gần nhất không muộn hơn ngày xem (`daily_fitness_age`); `date` là ngày Garmin tính số đó. */
export interface FitnessAgeReading {
  date: string;
  fitnessAge: number;
  chronologicalAge: number;
}

/** Hai số thể lực không theo ngày: số gần nhất đã có, không phải số của đúng ngày xem. */
export interface FitnessReadings {
  vo2Max: Vo2MaxReading | null;
  fitnessAge: FitnessAgeReading | null;
}

/** Bốn ô có nền cá nhân để so (chênh `deltaFromBaseline`). */
type BaselineKey = "hrv_night" | "resting_hr" | "sleep_duration" | "steps";

const UNITS: Record<MetricTileKey, MetricTile["unit"]> = {
  hrv_night: "ms",
  resting_hr: "bpm",
  sleep_duration: "min",
  steps: "steps",
  stress: "level",
  calories: "kcal",
  heart_rate: "bpm",
  vo2max: "ml_kg_min",
  fitness_age: "years",
};

/** Số chữ số thập phân khi hiển thị: HRV và nhịp tim một chữ số, thời gian ngủ (phút) và số bước là số nguyên. */
const DIGITS: Record<BaselineKey, number> = { hrv_night: 1, resting_hr: 1, sleep_duration: 0, steps: 0 };
const BASELINE_KEYS: readonly BaselineKey[] = ["hrv_night", "resting_hr", "sleep_duration", "steps"];

const round = (value: number, digits: number): number => {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
};

/**
 * Trung bình các giá trị có thật của 28 ngày trước `date` (không gồm `date`); `null` khi có dưới 14 ngày
 * có giá trị. `series` là giá trị theo ngày.
 */
export function baselineMean(date: string, series: ReadonlyMap<string, number | null>): number | null {
  const from = shiftDate(date, -DATA_WINDOW_DAYS);
  let sum = 0;
  let count = 0;
  for (const [day, value] of series) {
    if (day < from || day >= date || value === null) continue;
    sum += value;
    count += 1;
  }
  return count < BASELINE_DAYS_REQUIRED ? null : sum / count;
}

/** Số đo hợp lệ của Garmin: âm (Garmin dùng −1 cho "không có") hay vắng đều là chưa có số. */
const reading = (value: number | null | undefined): number | null => (value === null || value === undefined || value < 0 ? null : value);

/** Ngày của số đo khi khác ngày đang xem; `null` khi đúng ngày xem. */
const asOfDateOf = (readingDate: string, viewDate: string): string | null => (readingDate === viewDate ? null : readingDate);

/**
 * Chín ô chỉ số của ngày `date` theo thứ tự `METRIC_TILE_KEYS`. Bốn ô đầu kèm chênh so với trung bình 28 ngày
 * trước. Ba ô tiếp (Căng thẳng, Calo, Nhịp tim trong ngày) chỉ là số đo của ngày, không so với nền: ngày đang diễn
 * ra mới có một phần calo nên so với các ngày đủ sẽ lệch, và khoảng nhịp tim không có một nền đơn giản. Hai ô cuối
 * (VO2 max, Tuổi thể lực) là số Garmin tính lại thưa theo ngày nên lấy số gần nhất và ghi ngày của nó khi khác ngày
 * xem; không so với nền và không có chênh lệch.
 */
export function buildMetricTiles(
  date: string,
  metrics: readonly DailyMetricRow[],
  sleeps: readonly SleepRow[],
  fitness: FitnessReadings = { vo2Max: null, fitnessAge: null },
): MetricTile[] {
  const series: Record<BaselineKey, Map<string, number | null>> = {
    hrv_night: new Map(metrics.map((m) => [m.date, m.hrvNightMs])),
    resting_hr: new Map(metrics.map((m) => [m.date, m.restingHrBpm])),
    sleep_duration: new Map(sleeps.map((s) => [s.date, s.asleepSeconds / 60])),
    steps: new Map(metrics.map((m) => [m.date, m.steps])),
  };
  const baselineTiles = BASELINE_KEYS.map((key): MetricTile => {
    const today = series[key].get(date) ?? null;
    const mean = today === null ? null : baselineMean(date, series[key]);
    const digits = DIGITS[key];
    return {
      key,
      value: today === null ? null : round(today, digits),
      unit: UNITS[key],
      deltaFromBaseline: today === null || mean === null ? null : round(today - mean, digits),
      secondaryValue: null,
      qualifier: null,
      asOfDate: null,
    };
  });

  const day = metrics.find((m) => m.date === date);
  const stress = reading(day?.stressAvg);
  const minHr = reading(day?.minHrBpm);
  const maxHr = reading(day?.maxHrBpm);
  // Khoảng nhịp tim chỉ hiện khi có đủ hai đầu và đúng thứ tự.
  const hasRange = minHr !== null && maxHr !== null && minHr <= maxHr;
  const extraTiles: MetricTile[] = [
    {
      key: "stress",
      value: stress,
      unit: UNITS.stress,
      deltaFromBaseline: null,
      secondaryValue: null,
      // `unknown` là nhãn Garmin dùng khi không đủ dữ liệu để xếp mức.
      qualifier: stress === null || !day?.stressQualifier || day.stressQualifier === "unknown" ? null : day.stressQualifier,
      asOfDate: null,
    },
    {
      key: "calories",
      value: reading(day?.caloriesTotal),
      unit: UNITS.calories,
      deltaFromBaseline: null,
      secondaryValue: reading(day?.caloriesTotal) === null ? null : reading(day?.caloriesActive),
      qualifier: null,
      asOfDate: null,
    },
    {
      key: "heart_rate",
      value: hasRange ? minHr : null,
      unit: UNITS.heart_rate,
      deltaFromBaseline: null,
      secondaryValue: hasRange ? maxHr : null,
      qualifier: null,
      asOfDate: null,
    },
    {
      key: "vo2max",
      value: fitness.vo2Max === null ? null : round(fitness.vo2Max.value, 1),
      unit: UNITS.vo2max,
      deltaFromBaseline: null,
      secondaryValue: null,
      qualifier: null,
      asOfDate: fitness.vo2Max === null ? null : asOfDateOf(fitness.vo2Max.date, date),
    },
    {
      key: "fitness_age",
      value: fitness.fitnessAge === null ? null : Math.round(fitness.fitnessAge.fitnessAge),
      unit: UNITS.fitness_age,
      deltaFromBaseline: null,
      secondaryValue: fitness.fitnessAge === null ? null : fitness.fitnessAge.chronologicalAge,
      qualifier: null,
      asOfDate: fitness.fitnessAge === null ? null : asOfDateOf(fitness.fitnessAge.date, date),
    },
  ];
  const byKey = new Map([...baselineTiles, ...extraTiles].map((tile) => [tile.key, tile]));
  return METRIC_TILE_KEYS.map((key) => byKey.get(key)!);
}
