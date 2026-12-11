// Đọc từ DB đầu vào Strain đã gộp của một ngày sinh lý: mẫu nhịp tim và buổi tập của ngày, rồi áp
// `strainInputForDay` (gộp hai thiết bị, không tính hai lần). Chạy trong `withUserContext` của chính
// người được xem; RLS chặn dòng của người khác. Công thức Strain (TRIMP, thang 0–21) thuộc E3.
//
// Mẫu nhịp tim lấy trong cửa sổ Strain `[dậy D, ngủ đêm D)`: giờ ngủ là `sleep_start` của bản `sleeps`
// ngày D + 1, thiếu thì 04:00 ngày D + 1 (`strainDayWindow`). Buổi tập vẫn theo ngày sinh lý chứa giờ
// bắt đầu `[dậy D, dậy D + 1)` (Spec §2.1), để buổi tập không bị rơi khỏi mọi ngày.
import { activities, hrSamples, sleeps, withUserContext, type Database, type DataSource } from "@kinetiq/db";
import { physiologicalDayWindow, strainDayWindow, strainInputForDay, type StrainDayInput } from "@kinetiq/sources";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";

export interface StrainInputQuery {
  userId: string;
  source: DataSource;
  /** Ngày sinh lý `YYYY-MM-DD` (giờ Việt Nam). */
  date: string;
}

const nextDate = (date: string) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

type ActivityRow = typeof activities.$inferSelect;
type HrRow = { ts: Date; bpm: number };

export interface StrainInputReport {
  date: string;
  /** Cửa sổ Strain `[dậy D, ngủ đêm D)`: khoảng đọc mẫu nhịp tim. */
  window: { start: Date; end: Date };
  /** Ngày sinh lý `[dậy D, dậy D + 1)`: khoảng đọc buổi tập theo giờ bắt đầu. */
  dayWindow: { start: Date; end: Date };
  /**
   * Ranh giới của `window`: đầu lấy từ giờ dậy D (`sleeps.sleep_end`), cuối từ giờ ngủ đêm D
   * (`sleep_start` của bản `sleeps` ngày D + 1), hay mốc mặc định 04:00.
   */
  boundary: { start: "sleep" | "04:00"; end: "sleep" | "04:00" };
  input: StrainDayInput<HrRow, ActivityRow>;
}

export async function readStrainInput(db: Database, query: StrainInputQuery): Promise<StrainInputReport> {
  const next = nextDate(query.date);
  // Kiểm dạng ngày trước khi mở transaction.
  physiologicalDayWindow(query.date, null, null);
  return withUserContext(db, { userId: query.userId, role: "member" }, async (tx) => {
    const owner = (t: typeof sleeps | typeof hrSamples | typeof activities) =>
      and(eq(t.userId, query.userId), eq(t.source, query.source));
    const nights = await tx
      .select({ sleepDate: sleeps.sleepDate, sleepStart: sleeps.sleepStart, sleepEnd: sleeps.sleepEnd })
      .from(sleeps)
      .where(and(owner(sleeps), inArray(sleeps.sleepDate, [query.date, next])));
    const night = (d: string) => nights.find((w) => w.sleepDate === d) ?? null;
    const wake = night(query.date)?.sleepEnd ?? null;
    const bedtime = night(next)?.sleepStart ?? null;
    const window = strainDayWindow(query.date, wake, bedtime);
    const dayWindow = physiologicalDayWindow(query.date, wake, night(next)?.sleepEnd ?? null);

    const samples = await tx
      .select({ ts: hrSamples.ts, bpm: hrSamples.bpm })
      .from(hrSamples)
      .where(and(owner(hrSamples), gte(hrSamples.ts, window.start), lt(hrSamples.ts, window.end)))
      .orderBy(asc(hrSamples.ts));
    const dayActivities = await tx
      .select()
      .from(activities)
      .where(and(owner(activities), gte(activities.startAt, dayWindow.start), lt(activities.startAt, dayWindow.end)))
      .orderBy(asc(activities.startAt), asc(activities.sourceActivityId));

    return {
      date: query.date,
      window,
      dayWindow,
      boundary: {
        start: wake ? "sleep" : "04:00",
        end: bedtime ? "sleep" : "04:00",
      },
      input: strainInputForDay(samples, dayActivities),
    };
  });
}
