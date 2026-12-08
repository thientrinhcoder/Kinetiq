import { QUEUES, type SyncUserJob } from "../queues.js";
import { defineHandler, notImplemented } from "./define-handler.js";

/**
 * Handler `sync-user`: đồng bộ một người với một nguồn. `priority: true` để job thủ công
 * (`MANUAL_SYNC_PRIORITY`) chạy trước job theo lịch. #44 thay `notImplemented` bằng handler thật.
 */
export const syncUserHandler = defineHandler<SyncUserJob>(QUEUES.syncUser, { priority: true }, () =>
  notImplemented(QUEUES.syncUser, "#44"),
);
