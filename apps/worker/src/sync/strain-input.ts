// Đọc từ DB đầu vào Strain đã gộp của một ngày sinh lý: mẫu nhịp tim và buổi tập của ngày, rồi áp
// `strainInputForDay` (gộp hai thiết bị, không tính hai lần). Chạy trong `withUserContext` của chính
// người được xem; RLS chặn dòng của người khác. Công thức Strain (TRIMP, thang 0–21) thuộc E3.
import { activities, hrSamples, sleeps, withUserContext, type Database, type DataSource } from "@kinetiq/db";
import { physiologicalDayWindow, strainInputForDay, type StrainDayInput } from "@kinetiq/sources";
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
  window: { start: Date; end: Date };
  /** Ranh giới lấy từ giờ dậy (`sleeps.sleep_end`) hay mốc mặc định 04:00. */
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
    const wakes = await tx
      .select({ sleepDate: sleeps.sleepDate, sleepEnd: sleeps.sleepEnd })
      .from(sleeps)
      .where(and(owner(sleeps), inArray(sleeps.sleepDate, [query.date, next])));
    const wakeOf = (d: string) => wakes.find((w) => w.sleepDate === d)?.sleepEnd ?? null;
    const window = physiologicalDayWindow(query.date, wakeOf(query.date), wakeOf(next));

    const samples = await tx
      .select({ ts: hrSamples.ts, bpm: hrSamples.bpm })
      .from(hrSamples)
      .where(and(owner(hrSamples), gte(hrSamples.ts, window.start), lt(hrSamples.ts, window.end)))
      .orderBy(asc(hrSamples.ts));
    const dayActivities = await tx
      .select()
      .from(activities)
      .where(and(owner(activities), gte(activities.startAt, window.start), lt(activities.startAt, window.end)))
      .orderBy(asc(activities.startAt), asc(activities.sourceActivityId));

    return {
      date: query.date,
      window,
      boundary: {
        start: wakeOf(query.date) ? "sleep" : "04:00",
        end: wakeOf(next) ? "sleep" : "04:00",
      },
      input: strainInputForDay(samples, dayActivities),
    };
  });
}
