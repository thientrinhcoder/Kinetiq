import { z } from "zod";
import { IsoDateTimeSchema } from "./common.js";

/** Giãn cách tối thiểu giữa hai lần đồng bộ thủ công của một người: 5 phút. */
export const SYNC_COOLDOWN_SEC = 300;

export const SyncSourceSchema = z.enum(["garmin"]).meta({ id: "SyncSource" });

/** Thân `POST /api/sync`. */
export const SyncRequestSchema = z
  .object({ source: SyncSourceSchema })
  .meta({ id: "SyncRequest" });
export type SyncRequest = z.infer<typeof SyncRequestSchema>;

export const SyncRunStatusSchema = z
  .enum(["queued", "running", "succeeded", "failed"])
  .meta({ id: "SyncRunStatus" });
export type SyncRunStatus = z.infer<typeof SyncRunStatusSchema>;

/** Trạng thái một lần đồng bộ; trả về từ `POST /api/sync` và khi hỏi trạng thái. */
export const SyncRunSchema = z
  .object({
    runId: z.uuid(),
    source: SyncSourceSchema,
    status: SyncRunStatusSchema,
    requestedAt: IsoDateTimeSchema,
    finishedAt: IsoDateTimeSchema.nullable(),
    errorMessage: z.string().min(1).nullable(),
    /** Số giây còn phải chờ trước khi được đồng bộ thủ công lần nữa. */
    cooldownRemainingSec: z.number().int().min(0).max(SYNC_COOLDOWN_SEC),
    nextAllowedAt: IsoDateTimeSchema,
  })
  .refine((r) => (r.status === "failed") === (r.errorMessage !== null), {
    message: "errorMessage có khi và chỉ khi status là failed",
    path: ["errorMessage"],
  })
  .meta({ id: "SyncRun" });
export type SyncRun = z.infer<typeof SyncRunSchema>;
