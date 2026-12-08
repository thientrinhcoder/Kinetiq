import type { Database } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { jobIdFromKey } from "../job-keys.js";
import { loadSyncTargets } from "../list-sync-targets.js";
import { QUEUES, sendSyncUser, type SyncScheduleJob, type SyncUserJob } from "../queues.js";
import { dueMorningSlots, fixedSlotJobs, nominalFixedSlot, plannedJobKey, type PlannedSlot } from "./slots.js";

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
  return { planned, sent, skipped: planned.length - sent };
}
