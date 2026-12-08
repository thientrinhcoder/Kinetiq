import { QUEUES, type RecomputeScoresJob } from "../queues.js";
import { defineHandler, notImplemented } from "./define-handler.js";

/** Handler `recompute-scores`: tính lại điểm một người cho một ngày. #46 thay bằng handler thật. */
export const recomputeScoresHandler = defineHandler<RecomputeScoresJob>(QUEUES.recomputeScores, {}, () =>
  notImplemented(QUEUES.recomputeScores, "#46"),
);
