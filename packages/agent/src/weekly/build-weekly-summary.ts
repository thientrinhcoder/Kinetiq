// Tổng kết tuần Thứ Hai–Chủ nhật (Spec §10.10), hàm thuần: nhận số đo đã đọc từ DB, trả `WeeklySummary` đã qua schema
// kèm chữ tin Telegram dựng từ cùng số. Không I/O, không đọc đồng hồ.
//
// - Trung bình Hồi phục, Giấc ngủ (Sleep Score Garmin) và HRV (ms) của tuần này và tuần trước, làm tròn tới số nguyên
//   như khi hiển thị, để số trong chữ tin có nguyên văn trong `summary` (chênh lệch tính trên chính hai số đó).
// - Tổng Strain bảy ngày, một chữ số thập phân. Phút cường độ tuần theo luật §10.5 tính tới Chủ nhật: phút vùng 2–5
//   của các buổi tập trong tuần, mục tiêu trong hồ sơ, kèm phút từng vùng 1–5 và vùng tim nên tập tuần sau theo mục
//   tiêu thể lực (`zoneGuidance`, chỉ xét phân bố vùng và bảng kiểm của tuần; an toàn từng ngày do bản sáng quyết định).
// - Bảng kiểm liều tập của cả tuần (`trainingChecklist`, §10.5a) theo mục tiêu thể lực, kèm VO2 max gần nhất và xu hướng.
// - Thói quen: chỉ `clear` (§10.7), tối đa 2, xếp theo |Δ| chia ngưỡng của chỉ số rõ nhất. Mục riêng tư bị
//   `habitImpacts` loại trước khi tính.
// - Cảnh báo §9: tính lại bằng `baselineDeviation` cho từng ngày của tuần, gộp với cảnh báo chủ động đã lưu
//   (mã khuyên đi khám do lời khuyên buổi sáng ghi), nhóm theo mã kèm danh sách ngày.
import {
  HABIT_IMPACT,
  RECOMMENDATION_ALERT_CODES,
  WeeklySummarySchema,
  type HabitImpact,
  type IntensityWeek,
  type RecommendationAlertCode,
  type TrainingGoal,
  type WeeklyAlert,
  type WeeklyAverage,
  type WeeklySummary,
} from "@kinetiq/contracts";
import {
  baselineDeviation,
  EMPTY_HR_ZONES,
  habitImpacts,
  strongestClearMetric,
  sumHrZones,
  trainingChecklist,
  zoneGuidance,
  type BaselineDeviationDayInput,
  type ChecklistSession,
  type HabitImpactsInput,
  type Vo2MaxMeasure,
} from "@kinetiq/scoring";
import { renderWeeklySummary } from "../messages/weekly-message.js";

/** Số đo của một ngày lịch (giờ Việt Nam); `null` khi ngày đó chưa có số. */
export interface WeeklyDayReading {
  date: string;
  /** Điểm Hồi phục 0–100. */
  recovery: number | null;
  /** Sleep Score của Garmin 0–100 (đúng vòng Giấc ngủ của màn Hôm nay). */
  sleep: number | null;
  /** HRV đêm, ms. */
  hrvMs: number | null;
  /** Strain 0–21. */
  strain: number | null;
}

/**
 * Một buổi tập kèm số giây năm vùng tim (`activities.hr_zone_{1..5}_seconds`), môn, giờ bắt đầu và thời lượng; `date` là
 * ngày bắt đầu buổi `YYYY-MM-DD` giờ Việt Nam.
 */
export type WeeklyActivityZones = ChecklistSession;

/** Cảnh báo chủ động đã lưu (`proactive_alerts`) của một ngày. */
export interface WeeklyStoredAlert {
  date: string;
  code: RecommendationAlertCode;
}

export interface WeeklySummaryInput {
  /** Thứ Hai đầu tuần `YYYY-MM-DD`. */
  weekStart: string;
  /** Thời điểm sinh, ISO 8601 có độ lệch múi giờ. */
  generatedAt: string;
  /** Số đo các ngày `[weekStart − 7, weekStart + 6]` (tuần trước và tuần này); ngày ngoài khoảng bị bỏ qua. */
  days: readonly WeeklyDayReading[];
  /** Các ngày `journal_days.status = 'filled'`; chỉ ngày trong tuần được đếm. */
  journalFilledDates: readonly string[];
  /** Đầu vào của `habitImpacts` với `today` là Chủ nhật cuối tuần. */
  habitInput: HabitImpactsInput;
  /** Số đo đã lọc hợp lệ của `[weekStart − 28, weekStart + 6]` cho cảnh báo §9. */
  deviationDays: readonly BaselineDeviationDayInput[];
  /** Cảnh báo chủ động đã lưu; ngày ngoài tuần bị bỏ qua. */
  storedAlerts: readonly WeeklyStoredAlert[];
  /** Buổi tập kèm số giây vùng tim; buổi ngoài tuần bị bỏ qua. */
  activities: readonly WeeklyActivityZones[];
  /** Giờ bắt đầu giấc ngủ chính (mili giây epoch) các đêm của tuần và đêm Chủ nhật, cho mục buổi nặng sát giờ ngủ. */
  sleepStartsMs: readonly number[];
  /** VO2 max Garmin của 28 ngày tới Chủ nhật. */
  vo2Max: readonly Vo2MaxMeasure[];
  /** Mục tiêu phút cường độ tuần trong hồ sơ (chưa đặt thì 150). */
  intensityGoalMin: number;
  /** Mục tiêu thể lực trong hồ sơ. */
  trainingGoal: TrainingGoal;
}

/** Phần tổng kết không gồm chữ tin; chữ tin dựng từ đúng phần này. */
export type WeeklySummaryBody = Omit<WeeklySummary, "messageText">;

const DAY_MS = 86_400_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function dayNumber(date: string, label: string): number {
  const ms = DATE.test(date) ? Date.parse(`${date}T00:00:00Z`) : Number.NaN;
  if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
    throw new RangeError(`${label} "${date}" phải có dạng YYYY-MM-DD và là ngày có thật.`);
  }
  return ms / DAY_MS;
}

/** Cộng `days` ngày vào ngày `YYYY-MM-DD`. */
export function shiftDate(date: string, days: number): string {
  return new Date((dayNumber(date, "Ngày") + days) * DAY_MS).toISOString().slice(0, 10);
}

/** Thứ Hai đầu tuần (Thứ Hai–Chủ nhật) chứa `date`. */
export function weekStartOf(date: string): string {
  const weekday = new Date(dayNumber(date, "Ngày") * DAY_MS).getUTCDay(); // 0 = Chủ nhật
  return shiftDate(date, -((weekday + 6) % 7));
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

/** Trung bình các số có (bỏ `null`), làm tròn số nguyên; không có số nào thì `null`. */
function average(values: readonly (number | null)[]): number | null {
  const present = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (present.length === 0) return null;
  return Math.round(present.reduce((sum, v) => sum + v, 0) / present.length);
}

function weeklyAverage(thisWeek: readonly WeeklyDayReading[], lastWeek: readonly WeeklyDayReading[], pick: (d: WeeklyDayReading) => number | null): WeeklyAverage {
  return { thisWeek: average(thisWeek.map(pick)), lastWeek: average(lastWeek.map(pick)) };
}

/**
 * Phút cường độ tuần tính tới Chủ nhật theo §10.5: round(Σ giây vùng 2–5 / 60) của các buổi tập Thứ Hai–Chủ nhật, mục
 * tiêu trong hồ sơ, kèm phút từng vùng. Buổi không có số vùng tim bị bỏ qua; tuần không có buổi nào thì 0 phút.
 */
function intensityWeekOf(weekStart: string, goalMin: number, activities: readonly WeeklyActivityZones[]): IntensityWeek {
  if (!(Number.isInteger(goalMin) && goalMin > 0)) throw new RangeError(`Mục tiêu phút cường độ phải là số nguyên dương, nhận ${goalMin}.`);
  const weekEnd = shiftDate(weekStart, 6);
  const totals = sumHrZones(activities.filter((a) => a.date >= weekStart && a.date <= weekEnd).map((a) => a.zoneSeconds));
  const doneMin = totals?.intensityMin ?? 0;
  return { weekStart, goalMin, doneMin, remainingMin: Math.max(0, goalMin - doneMin), zones: totals?.zones ?? { ...EMPTY_HR_ZONES } };
}

/** Tối đa hai thói quen có chỉ số `clear`, xếp theo |Δ| chia ngưỡng của chỉ số rõ nhất (giảm dần). */
export function pickWeeklyHabits(items: readonly HabitImpact[]): HabitImpact[] {
  const ranked = items.flatMap((item) => {
    const metric = strongestClearMetric(item.metrics);
    const m = metric ? item.metrics[metric] : null;
    return metric && m?.status === "clear" ? [{ item, score: Math.abs(m.delta) / HABIT_IMPACT.thresholds[metric] }] : [];
  });
  // Sắp ổn định: hoà điểm thì giữ thứ tự danh mục.
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, HABIT_IMPACT.maxInAdvice).map((r) => r.item);
}

/** Cảnh báo §9 của tuần, nhóm theo mã (thứ tự `RECOMMENDATION_ALERT_CODES`), ngày tăng dần không trùng. */
export function weeklyAlerts(
  weekStart: string,
  deviationDays: readonly BaselineDeviationDayInput[],
  storedAlerts: readonly WeeklyStoredAlert[],
): WeeklyAlert[] {
  const weekEnd = shiftDate(weekStart, 6);
  const datesByCode = new Map<RecommendationAlertCode, Set<string>>();
  const add = (code: RecommendationAlertCode, date: string) => {
    let dates = datesByCode.get(code);
    if (!dates) datesByCode.set(code, (dates = new Set()));
    dates.add(date);
  };
  for (const day of baselineDeviation({ from: weekStart, to: weekEnd, days: deviationDays })) {
    for (const alert of day.alerts) add(alert.code, day.date);
  }
  for (const stored of storedAlerts) {
    if (stored.date >= weekStart && stored.date <= weekEnd) add(stored.code, stored.date);
  }
  return RECOMMENDATION_ALERT_CODES.flatMap((code) => {
    const dates = datesByCode.get(code);
    return dates ? [{ code, dates: [...dates].sort() }] : [];
  });
}

/**
 * Dựng tổng kết tuần `weekStart` (Thứ Hai) và chữ tin. Ném `RangeError` khi `weekStart` không phải Thứ Hai hoặc
 * `habitInput.today` không phải Chủ nhật của tuần; kết quả lệch hợp đồng thì ném lỗi của schema, không trả số sai.
 */
export function buildWeeklySummary(input: WeeklySummaryInput): WeeklySummary {
  const { weekStart } = input;
  if (weekStartOf(weekStart) !== weekStart) throw new RangeError(`weekStart "${weekStart}" phải là Thứ Hai.`);
  const weekEnd = shiftDate(weekStart, 6);
  if (input.habitInput.today !== weekEnd) {
    throw new RangeError(`habitInput.today "${input.habitInput.today}" phải là Chủ nhật ${weekEnd} của tuần.`);
  }
  const lastWeekStart = shiftDate(weekStart, -7);
  const thisWeek = input.days.filter((d) => d.date >= weekStart && d.date <= weekEnd);
  const lastWeek = input.days.filter((d) => d.date >= lastWeekStart && d.date < weekStart);

  const strains = thisWeek.map((d) => d.strain).filter((v): v is number => v !== null && Number.isFinite(v));
  const journalDays = new Set(input.journalFilledDates.filter((d) => d >= weekStart && d <= weekEnd));

  const intensityWeek = intensityWeekOf(weekStart, input.intensityGoalMin, input.activities);
  const checklist = trainingChecklist({
    goal: input.trainingGoal,
    date: weekEnd,
    intensityWeek,
    sessions: input.activities,
    sleepStartsMs: input.sleepStartsMs,
    vo2Max: input.vo2Max,
  });
  const body: WeeklySummaryBody = {
    weekStart,
    weekEnd,
    generatedAt: input.generatedAt,
    averages: {
      recovery: weeklyAverage(thisWeek, lastWeek, (d) => d.recovery),
      sleep: weeklyAverage(thisWeek, lastWeek, (d) => d.sleep),
      hrv: weeklyAverage(thisWeek, lastWeek, (d) => d.hrvMs),
    },
    strainTotal: strains.length === 0 ? null : round1(strains.reduce((sum, v) => sum + v, 0)),
    intensityWeek,
    zoneGuidance: zoneGuidance({
      goal: input.trainingGoal,
      zones: intensityWeek.zones ?? null,
      goalMin: intensityWeek.goalMin,
      recoveryZone: null,
      acwr: null,
      holdBack: false,
      checklist,
    }),
    checklist,
    journalDaysFilled: journalDays.size,
    habits: pickWeeklyHabits(habitImpacts(input.habitInput).items),
    alerts: weeklyAlerts(weekStart, input.deviationDays, input.storedAlerts),
  };
  return WeeklySummarySchema.parse({ ...body, messageText: renderWeeklySummary(body) });
}
