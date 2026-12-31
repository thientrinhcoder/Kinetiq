import type { HandlerRegistration } from "./define-handler.js";
import { historyBackfillHandler } from "./history-backfill.js";
import { historyExtendHandler } from "./history-extend.js";
import { recomputeHistoryHandler } from "./history-recompute.js";
import { recomputeDerivedHandler } from "./recompute-derived.js";
import { recomputeScoresHandler } from "./recompute-scores.js";
import { syncScheduleHandler } from "./sync-schedule.js";
import { syncUserHandler } from "./sync-user.js";
import { weeklySummaryHandler } from "./weekly-summary.js";
import { generateAdviceHandler } from "./generate-advice.js";

export * from "./define-handler.js";

/** Mọi handler worker đăng ký lúc khởi động. Luồng thêm hàng đợi mới thì thêm một dòng ở đây. */
export const HANDLERS: readonly HandlerRegistration[] = [
  syncUserHandler,
  recomputeScoresHandler,
  syncScheduleHandler,
  historyBackfillHandler,
  historyExtendHandler,
  recomputeHistoryHandler,
  recomputeDerivedHandler,
  weeklySummaryHandler,
  generateAdviceHandler,
];
