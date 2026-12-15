import type { Database } from "@kinetiq/db";
import type { PgBoss } from "pg-boss";
import { errorText } from "../error-text.js";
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

/** Trạng thái đọc gần nhất của một người trong tuần đang xét, để nhịp mỗi phút không mở transaction cho mọi người. */
interface WeeklyStateEntry {
  weeklySummaryTime: string | null;
  hasSummary: boolean;
  readAt: number;
}

/** Đọc lại giờ đặt tổng kết sau chừng này: đổi giờ giữa Chủ nhật có hiệu lực chậm nhất sau khoảng này. */
export const WEEKLY_STATE_TTL_MS = 10 * 60_000;

/**
 * Bộ nhớ của nhịp tổng kết tuần trong một tiến trình worker: người đã có tổng kết hay đã được gửi job thì không đọc lại
 * trong tuần đó; người chưa tới giờ thì dùng giờ đặt đã đọc trong `WEEKLY_STATE_TTL_MS`. Worker khởi động lại thì đọc
 * lại từ đầu; job có id cố định nên không gửi trùng.
 */
export class WeeklyTickMemo {
  private weekStart: string | null = null;
  private readonly done = new Set<string>();
  private readonly states = new Map<string, WeeklyStateEntry>();

  forWeek(weekStart: string): this {
    if (this.weekStart !== weekStart) {
      this.weekStart = weekStart;
      this.done.clear();
      this.states.clear();
    }
    return this;
  }

  isDone(userId: string): boolean {
    return this.done.has(userId);
  }

  markDone(userId: string): void {
    this.done.add(userId);
    this.states.delete(userId);
  }

  fresh(userId: string, now: number): WeeklyStateEntry | null {
    const entry = this.states.get(userId);
    return entry && now - entry.readAt < WEEKLY_STATE_TTL_MS ? entry : null;
  }

  remember(userId: string, entry: WeeklyStateEntry): void {
    if (entry.hasSummary) this.markDone(userId);
    else this.states.set(userId, entry);
  }
}

const weeklyMemo = new WeeklyTickMemo();

/**
 * Tổng kết tuần đến hạn ở nhịp `at` (Spec §10.10). Ngày khác Chủ nhật trả ngay, không đọc DB. Chủ nhật: lấy người từ
 * `list_sync_targets()`, đọc giờ đặt và tổng kết đã có của từng người trong ngữ cảnh của chính họ (RLS), rồi gửi job
 * với id cố định cho người đã tới giờ mà chưa có dòng, nên worker lỡ nhịp vẫn bù trong cùng Chủ nhật. Người đã xong
 * và giờ đặt vừa đọc được nhớ trong `memo` để không đọc lại mỗi phút. Lỗi của một người (đọc trạng thái, gửi job) chỉ
 * được log tên và mã lỗi rồi bỏ qua người đó tới nhịp sau, không dừng vòng của người khác; lỗi đọc danh sách người thì
 * ném lại để pg-boss thử lại job nhịp.
 */
export async function runWeeklySummaryTick(deps: FanOutDeps, at: Date, memo: WeeklyTickMemo = weeklyMemo): Promise<WeeklyFanOutResult> {
  const weekStart = weeklySummaryWeekStart(at);
  if (weekStart === null) return { due: [], sent: 0 };
  memo.forWeek(weekStart);
  const now = at.getTime();
  const userIds = [...new Set((await loadSyncTargets(deps.db)).map((t) => t.userId))].filter((id) => !memo.isDone(id));
  const candidates = [];
  for (const userId of userIds) {
    let state = memo.fresh(userId, now);
    if (state === null) {
      try {
        state = { ...(await readWeeklySummaryState(deps.db, userId, weekStart)), readAt: now };
      } catch (err) {
        console.error(`[worker] lịch tổng kết tuần ${weekStart}: không đọc được trạng thái của ${userId}: ${errorText(err)}`);
        continue;
      }
      memo.remember(userId, state);
    }
    candidates.push({ userId, weeklySummaryTime: state.weeklySummaryTime, hasSummary: state.hasSummary });
  }
  const due = dueWeeklySummaries(candidates, at);
  let sent = 0;
  for (const item of due) {
    try {
      if (await sendWeeklySummary(deps.boss, item)) sent += 1;
      // Job mới hay đã có (id cố định) đều là xong với nhịp này.
      memo.markDone(item.userId);
    } catch (err) {
      console.error(`[worker] lịch tổng kết tuần ${weekStart}: không gửi được job của ${item.userId}: ${errorText(err)}`);
    }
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
