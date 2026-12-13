// Đầu vào Căng thẳng (Spec §16) của từng ngày sinh lý, đọc từ DB cho `loadScoreDataset`.
//
// Cùng cửa sổ với Strain (`[dậy D, ngủ đêm D)`, từ `readStrainInput`) nhưng đọc mẫu nhịp tim rộng hơn để:
//   - làm mượt ±5 phút ở hai mép cửa sổ đúng như công thức (mẫu ngoài cửa sổ chỉ làm hàng xóm);
//   - tính `stress.sleep_avg` trên giấc ngủ chính đêm trước (kết thúc ở đầu cửa sổ).
// Hoạt động lấy mọi buổi (không loại buổi trùng thiết bị: hai bản trùng giờ chỉ làm khoảng loại trùng nhau)
// bắt đầu trong 6 giờ trước cửa sổ tới hết cửa sổ, để đệm 30 phút sau tập của buổi bắt đầu trước giờ dậy
// vẫn được tính. Mẫu nhịp tim đọc thẳng `hr_samples` (khoá chính theo `ts` nên không trùng).
import { activities, hrSamples, withUserContext, type Database, type DataSource } from "@kinetiq/db";
import { STRESS, type ScoreDayHrRow, type ScoreDayStressRow } from "@kinetiq/scoring";
import { and, asc, eq, gte, lt } from "drizzle-orm";

const MIN_MS = 60_000;
const HOUR_MS = 60 * MIN_MS;
/** Hoạt động bắt đầu trước giờ dậy tới chừng này vẫn có thể còn đệm sau tập chồng lên đầu cửa sổ. */
const ACTIVITY_LOOKBACK_MS = 6 * HOUR_MS;

/** Giấc ngủ chính của một ngày (`sleeps.sleep_date`): đêm kết thúc sáng ngày đó. */
export interface StressNight {
  date: string;
  start: Date;
  end: Date;
}

const nextDate = (date: string): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + 24 * HOUR_MS).toISOString().slice(0, 10);

/**
 * Đầu vào Căng thẳng cho từng ngày trong `dates` mà `hrDays` có cửa sổ. Chạy trong `withUserContext` của chính
 * người được tính (RLS chặn dòng người khác). `nights` phải phủ cả ngày D và D + 1 của mỗi ngày D.
 */
export async function readStressDays(
  db: Database,
  userId: string,
  source: DataSource,
  dates: readonly string[],
  hrDays: readonly ScoreDayHrRow[],
  nights: readonly StressNight[],
): Promise<ScoreDayStressRow[]> {
  const marginMs = STRESS.smoothHalfWidthMinutes * MIN_MS;
  const windowOf = new Map(hrDays.map((day) => [day.date, day.window]));
  const nightOf = new Map(nights.map((n) => [n.date, n]));

  return withUserContext(db, { userId, role: "member" }, async (tx) => {
    const rows: ScoreDayStressRow[] = [];
    for (const date of dates) {
      const window = windowOf.get(date);
      if (!window) continue;
      const mainSleep = nightOf.get(date) ?? null;
      const nextNight = nightOf.get(nextDate(date)) ?? null;
      const from = new Date(Math.min(window.start.getTime(), mainSleep?.start.getTime() ?? Infinity) - marginMs);
      const to = new Date(window.end.getTime() + marginMs);

      const samples = await tx
        .select({ ts: hrSamples.ts, bpm: hrSamples.bpm })
        .from(hrSamples)
        .where(
          and(eq(hrSamples.userId, userId), eq(hrSamples.source, source), gte(hrSamples.ts, from), lt(hrSamples.ts, to)),
        )
        .orderBy(asc(hrSamples.ts));
      const dayActivities = await tx
        .select({ startAt: activities.startAt, durationSeconds: activities.durationSeconds })
        .from(activities)
        .where(
          and(
            eq(activities.userId, userId),
            eq(activities.source, source),
            gte(activities.startAt, new Date(window.start.getTime() - ACTIVITY_LOOKBACK_MS)),
            lt(activities.startAt, window.end),
          ),
        );

      rows.push({
        date,
        window,
        samples,
        sleepWindows: [mainSleep, nextNight]
          .filter((n): n is StressNight => n !== null)
          .map((n) => ({ start: n.start, end: n.end })),
        mainSleep: mainSleep ? { start: mainSleep.start, end: mainSleep.end } : null,
        activities: dayActivities.map((a) => ({
          start: a.startAt,
          end: new Date(a.startAt.getTime() + a.durationSeconds * 1000),
        })),
      });
    }
    return rows;
  });
}
