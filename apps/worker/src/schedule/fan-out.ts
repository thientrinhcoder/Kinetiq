import type { Database } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { jobIdFromKey } from "../job-keys.js";
import { loadSyncTargets } from "../list-sync-targets.js";
import { QUEUES, sendSyncUser, sendWeeklySummary, type SyncScheduleJob, type SyncUserJob } from "../queues.js";
import { readWeeklySummaryState } from "../weekly/weekly-summary-store.js";
import { dueMorningSlots, fixedSlotJobs, nominalFixedSlot, plannedJobKey, type PlannedSlot } from "./slots.js";
import { dueWeeklySummaries, weeklySummaryWeekStart, type DueWeeklySummary } from "./weekly-slots.js";

export interface FanOutDeps {
  boss: PgBoss;
  db: Database;
}

export interface FanOutResult {
  /** Job đồng bộ đến hạn ở nhịp này. */
  planned: PlannedSlot[];
  /** Số job mới gửi vào `sync-user`. */
  sent: number;
  /** Số job đã có từ trước (cùng id cố định), bỏ qua. */
  skipped: number;
  /** Tổng kết tuần đến hạn ở nhịp mỗi phút (chỉ Chủ nhật); `null` ở nhịp mốc cố định. */
  weekly: WeeklyFanOutResult | null;
}

export interface WeeklyFanOutResult {
  due: DueWeeklySummary[];
  /** Số job `weekly-summary` mới gửi. */
  sent: number;
}

/**
 * Tổng kết tuần đến hạn ở nhịp `at` (Spec §10.10). Ngày khác Chủ nhật trả ngay, không đọc DB. Chủ nhật: lấy người từ
 * `list_sync_targets()`, đọc giờ đặt và tổng kết đã có của từng người trong ngữ cảnh của chính họ (RLS), rồi gửi job
 * với id cố định cho người đã tới giờ mà chưa có dòng, nên worker lỡ nhịp vẫn bù trong cùng Chủ nhật. Lỗi được ném
 * lại để pg-boss thử lại job nhịp; job đã gửi không bị gửi trùng.
 */
export async function runWeeklySummaryTick(deps: FanOutDeps, at: Date): Promise<WeeklyFanOutResult> {
  const weekStart = weeklySummaryWeekStart(at);
  if (weekStart === null) return { due: [], sent: 0 };
  const userIds = [...new Set((await loadSyncTargets(deps.db)).map((t) => t.userId))];
  const candidates = [];
  for (const userId of userIds) {
    candidates.push({ userId, ...(await readWeeklySummaryState(deps.db, userId, weekStart)) });
  }
  const due = dueWeeklySummaries(candidates, at);
  let sent = 0;
  for (const item of due) {
    if (await sendWeeklySummary(deps.boss, item)) sent += 1;
  }
  if (sent > 0) console.log(`[worker] lịch tổng kết tuần ${weekStart}: ${sent} job mới`);
  return { due, sent };
}

/**
 * Gửi một job đồng bộ theo lịch với id cố định từ `plannedJobKey`. Mốc cố định đi qua `sendSyncUser`
 * (khoá `<user>:<mốc>`); mốc trước tin sáng dùng khoá `<user>:<mốc>:morning` cùng cách gửi. Trả id
 * job, hoặc `null` khi job đã có.
 */
export async function sendPlannedSync(boss: PgBoss, planned: PlannedSlot): Promise<string | null> {
  const job: SyncUserJob = {
    userId: planned.userId,
    source: planned.source,
    trigger: "scheduled",
    slot: planned.slot,
    runTrigger: planned.trigger,
  };
  if (planned.trigger === "schedule") return sendSyncUser(boss, job);
  const key = plannedJobKey(planned);
  return boss.send(QUEUES.syncUser, job, { id: jobIdFromKey(QUEUES.syncUser, key), singletonKey: key });
}

/**
 * Xử lý một job nhịp của lịch ở thời điểm `at` (`createdOn` của job nhịp, hoặc giờ giả khi simulate):
 * đọc `list_sync_targets()` rồi gửi job `sync-user` cho từng người đến hạn. Chạy lại cùng nhịp (job
 * nhịp được thử lại, worker khởi động lại) chỉ gửi phần còn thiếu. Lỗi đọc danh sách hay gửi job được
 * ném lại để pg-boss thử lại job nhịp.
 */
export async function runScheduleTick(deps: FanOutDeps, tick: SyncScheduleJob, at: Date): Promise<FanOutResult> {
  const targets = await loadSyncTargets(deps.db);
  const planned =
    tick.kind === "schedule" ? fixedSlotJobs(targets, nominalFixedSlot(at, tick.time)) : dueMorningSlots(targets, at);
  let sent = 0;
  for (const item of planned) {
    if (await sendPlannedSync(deps.boss, item)) sent += 1;
  }
  const weekly = tick.kind === "morning" ? await runWeeklySummaryTick(deps, at) : null;
  return { planned, sent, skipped: planned.length - sent, weekly };
}
