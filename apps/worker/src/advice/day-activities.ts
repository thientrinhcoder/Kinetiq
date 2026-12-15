import type { ScoreDay, TodayActivity } from "@kinetiq/contracts";
import type { ActivityRow } from "./day-reads.js";

const round1 = (value: number): number => Math.round(value * 10) / 10;
const byStart = (a: TodayActivity, b: TodayActivity): number => Date.parse(a.startAt) - Date.parse(b.startAt);

/**
 * Hoạt động trong ngày. Ngày có điểm Strain: lấy đúng các buổi đã tính vào Strain (đã cắt theo cửa sổ
 * ngày của §2.1), kèm Strain từng buổi. Ngày chưa có điểm Strain: lấy `rows` của ngày giờ Việt Nam, Strain
 * từng buổi `null`. Sắp theo giờ bắt đầu tăng dần; thời lượng làm tròn phút.
 */
export function pickTodayActivities(strain: ScoreDay["strain"], rows: readonly ActivityRow[]): TodayActivity[] {
  const list: TodayActivity[] =
    strain.value !== null
      ? strain.activities.map((a) => ({
          activityId: a.activityId,
          type: a.type,
          name: a.name,
          startAt: a.startAt,
          durationMin: Math.round(a.durationMin),
          strain: round1(a.strain),
        }))
      : rows.map((r) => ({
          activityId: r.sourceActivityId,
          type: r.activityType,
          name: r.name,
          startAt: r.startAt.toISOString(),
          durationMin: Math.round(r.durationSeconds / 60),
          strain: null,
        }));
  return list.sort(byStart);
}
