// Đọc đầu vào, dựng và lưu tổng kết tuần (Spec §10.10) của một người. Mọi truy vấn chạy trong `withUserContext` của
// chính người đó (role `member`), nên RLS chặn dòng của người khác. Dựng bằng hàm thuần `buildWeeklySummary` của
// `@kinetiq/agent`; ghi upsert theo khoá `(user_id, week_start)`, chạy lại chỉ thay nội dung, không thêm dòng.
import { buildWeeklySummary, shiftDate, weekStartOf, type WeeklyDayReading, type WeeklyStoredAlert, type WeeklySummaryInput } from "@kinetiq/agent";
import type { RecommendationAlertCode, WeeklySummary } from "@kinetiq/contracts";
import {
  dailyMetrics,
  journalDays,
  notificationPrefs,
  proactiveAlerts,
  scores,
  sleeps,
  weeklySummaries,
  withUserContext,
  type Database,
  type UserTransaction,
} from "@kinetiq/db";
import { ALGO_VERSION, pickAlgoVersion } from "@kinetiq/scoring";
import { and, between, eq, inArray, isNotNull } from "drizzle-orm";
import { checklistSessionOf, readActivityZones, readSleepStarts, readTrainingGoals, readVo2Max } from "../advice/day-reads.js";
import { readDeviationInputs } from "../advice/deviation-inputs.js";
import { readHabitImpactInput } from "../habits/habit-impact-input.js";

const MEMBER = "member" as const;

/** Thứ Hai `weekStart` hợp lệ; sai thì ném lỗi tiếng Việt. */
export function assertWeekStart(weekStart: string): void {
  let monday: string;
  try {
    monday = weekStartOf(weekStart);
  } catch {
    throw new RangeError(`Tuần "${weekStart}" phải là ngày YYYY-MM-DD có thật.`);
  }
  if (monday !== weekStart) throw new RangeError(`Tuần "${weekStart}" phải bắt đầu vào Thứ Hai (gần nhất: ${monday}).`);
}

/**
 * Số đo từng ngày của `[from, to]`: Hồi phục, Strain từ `scores` (mỗi ngày một phiên bản công thức, ưu tiên bản hiện
 * hành như màn điểm); Giấc ngủ là Sleep Score của Garmin (`sleeps.vendor_score`), đúng số vòng Giấc ngủ trên màn Hôm
 * nay; HRV đêm từ `daily_metrics` của Garmin.
 */
async function readDays(tx: UserTransaction, userId: string, from: string, to: string): Promise<WeeklyDayReading[]> {
  const scoreRows = await tx
    .select({ date: scores.scoreDate, kind: scores.kind, value: scores.value, algoVersion: scores.algoVersion })
    .from(scores)
    .where(
      and(
        eq(scores.userId, userId),
        inArray(scores.kind, ["recovery", "strain"]),
        between(scores.scoreDate, from, to),
        isNotNull(scores.value),
      ),
    );
  const metricRows = await tx
    .select({ date: dailyMetrics.metricDate, hrv: dailyMetrics.hrvNightAvgMs })
    .from(dailyMetrics)
    .where(and(eq(dailyMetrics.userId, userId), eq(dailyMetrics.source, "garmin"), between(dailyMetrics.metricDate, from, to)));
  const sleepRows = await tx
    .select({ date: sleeps.sleepDate, score: sleeps.vendorScore })
    .from(sleeps)
    .where(and(eq(sleeps.userId, userId), eq(sleeps.source, "garmin"), between(sleeps.sleepDate, from, to), isNotNull(sleeps.vendorScore)));

  const byDate = new Map<string, WeeklyDayReading>();
  const dayOf = (date: string): WeeklyDayReading => {
    let d = byDate.get(date);
    if (!d) {
      d = { date, recovery: null, sleep: null, hrvMs: null, strain: null };
      byDate.set(date, d);
    }
    return d;
  };
  for (const [date, rows] of Map.groupBy(scoreRows, (r) => r.date)) {
    const version = pickAlgoVersion(new Set(rows.map((r) => r.algoVersion)), ALGO_VERSION);
    for (const row of rows) {
      if (row.algoVersion !== version || row.value === null) continue;
      if (row.kind === "recovery") dayOf(date).recovery = row.value;
      else dayOf(date).strain = row.value;
    }
  }
  // Như vòng Giấc ngủ của màn Hôm nay: điểm ngoài 0–100 coi như Garmin không trả điểm.
  for (const row of sleepRows) {
    if (row.score !== null && Number.isFinite(row.score) && row.score >= 0 && row.score <= 100) dayOf(row.date).sleep = row.score;
  }
  for (const row of metricRows) dayOf(row.date).hrvMs = row.hrv;
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Đầu vào của `buildWeeklySummary` cho tuần `weekStart`, đọc trên `tx` của chính người `userId`. */
export async function readWeeklySummaryInput(
  tx: UserTransaction,
  userId: string,
  weekStart: string,
  generatedAt: Date,
): Promise<WeeklySummaryInput> {
  assertWeekStart(weekStart);
  const weekEnd = shiftDate(weekStart, 6);
  const days = await readDays(tx, userId, shiftDate(weekStart, -7), weekEnd);
  const filled = await tx
    .select({ date: journalDays.date })
    .from(journalDays)
    .where(and(eq(journalDays.userId, userId), eq(journalDays.status, "filled"), between(journalDays.date, weekStart, weekEnd)));
  const habitInput = await readHabitImpactInput(tx, userId, weekEnd);
  const deviationDays = await readDeviationInputs(tx, userId, weekStart, weekEnd);
  const activities = await readActivityZones(tx, userId, weekStart, weekEnd);
  const goals = await readTrainingGoals(tx, userId);
  // Đêm Chủ nhật có `sleep_date` là Thứ Hai tuần sau; VO2 max 28 ngày tới Chủ nhật (Spec §19.1).
  const sleepStarts = await readSleepStarts(tx, userId, weekStart, shiftDate(weekEnd, 1));
  const vo2Max = await readVo2Max(tx, userId, shiftDate(weekEnd, -27), weekEnd);
  const stored = await tx
    .select({ date: proactiveAlerts.date, code: proactiveAlerts.code })
    .from(proactiveAlerts)
    .where(and(eq(proactiveAlerts.userId, userId), between(proactiveAlerts.date, weekStart, weekEnd)));
  return {
    weekStart,
    generatedAt: generatedAt.toISOString(),
    days,
    journalFilledDates: filled.map((r) => r.date),
    habitInput,
    deviationDays,
    // Cột `code` có CHECK theo đúng tập mã cảnh báo chủ động của hợp đồng.
    storedAlerts: stored.map((r): WeeklyStoredAlert => ({ date: r.date, code: r.code as RecommendationAlertCode })),
    activities: activities.map(checklistSessionOf),
    sleepStartsMs: sleepStarts.map((d) => d.getTime()),
    vo2Max,
    intensityGoalMin: goals.weeklyIntensityGoalMin,
    trainingGoal: goals.trainingGoal,
  };
}

/**
 * Dựng và lưu tổng kết tuần `weekStart` của `userId` trong một giao dịch: chạy lại cho cùng tuần chỉ ghi đè nội dung
 * (upsert theo `(user_id, week_start)`). Trả tổng kết đã lưu. Lỗi đọc, lỗi schema hay lỗi ghi được ném lại nguyên vẹn
 * và giao dịch bị huỷ, không để lại dòng dở.
 */
export async function generateWeeklySummary(db: Database, userId: string, weekStart: string, now: Date = new Date()): Promise<WeeklySummary> {
  assertWeekStart(weekStart);
  if (!userId.trim()) throw new TypeError("Tổng kết tuần cần userId");
  return withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const summary = buildWeeklySummary(await readWeeklySummaryInput(tx, userId, weekStart, now));
    const values = { payload: summary, messageText: summary.messageText, generatedAt: now };
    await tx
      .insert(weeklySummaries)
      .values({ userId, weekStart, ...values })
      .onConflictDoUpdate({ target: [weeklySummaries.userId, weeklySummaries.weekStart], set: values });
    return summary;
  });
}

/** Người `userId` đã có tổng kết tuần `weekStart` chưa, và giờ đặt tổng kết tuần (`null` khi chưa có dòng cài đặt). */
export async function readWeeklySummaryState(
  db: Database,
  userId: string,
  weekStart: string,
): Promise<{ weeklySummaryTime: string | null; hasSummary: boolean }> {
  return withUserContext(db, { userId, role: MEMBER }, async (tx) => {
    const [prefs] = await tx
      .select({ time: notificationPrefs.weeklySummaryTime })
      .from(notificationPrefs)
      .where(eq(notificationPrefs.userId, userId))
      .limit(1);
    const [row] = await tx
      .select({ weekStart: weeklySummaries.weekStart })
      .from(weeklySummaries)
      .where(and(eq(weeklySummaries.userId, userId), eq(weeklySummaries.weekStart, weekStart)))
      .limit(1);
    return { weeklySummaryTime: prefs?.time ?? null, hasSummary: row !== undefined };
  });
}
