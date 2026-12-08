import type { JobWithMetadata } from "pg-boss";
import { QUEUES, type SyncScheduleJob } from "../queues.js";
import { runScheduleTick } from "../schedule/fan-out.js";
import { registerSyncSchedules } from "../schedule/register.js";
import { defineHandler, type HandlerRegistration } from "./define-handler.js";

/**
 * Handler `sync-schedule`: mỗi job nhịp (6 mốc cố định, nhịp mỗi phút cho mốc trước tin sáng) gửi job
 * `sync-user` cho người đến hạn. Mốc tính từ `createdOn` của job nhịp (`includeMetadata`), nên lần thử
 * lại cho cùng mốc.
 */
const tickHandler = defineHandler<SyncScheduleJob>(
  QUEUES.syncSchedule,
  { includeMetadata: true },
  ({ boss, database }) =>
    async (jobs) => {
      for (const job of jobs as JobWithMetadata<SyncScheduleJob>[]) {
        const result = await runScheduleTick({ boss, db: database.db }, job.data, job.createdOn);
        if (result.planned.length > 0) {
          console.log(
            `[worker] lịch ${job.data.kind === "schedule" ? job.data.time : "trước tin sáng"}: ` +
              `${result.sent} job mới, ${result.skipped} job đã có`,
          );
        }
      }
    },
);

/** Đăng ký lịch pg-boss (upsert, không trùng khi khởi động lại) rồi mới nhận job nhịp. */
export const syncScheduleHandler: HandlerRegistration = {
  queue: QUEUES.syncSchedule,
  register: async (deps) => {
    await registerSyncSchedules(deps.boss);
    return tickHandler.register(deps);
  },
};
