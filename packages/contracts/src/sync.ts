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
    /**
     * Lời báo khi nguồn bắt chờ và Kinetiq đã hẹn tự thử lại, ví dụ "Garmin đang giới hạn số lần gọi.
     * Kinetiq sẽ tự thử lại sau 20 giây (lần 1/3)." Chỉ có khi `status` là `queued`.
     */
    retryNotice: z.string().min(1).nullable().default(null),
    /** Số giây còn phải chờ trước khi được đồng bộ thủ công lần nữa. */
    cooldownRemainingSec: z.number().int().min(0).max(SYNC_COOLDOWN_SEC),
    nextAllowedAt: IsoDateTimeSchema,
  })
  .refine((r) => (r.status === "failed") === (r.errorMessage !== null), {
    message: "errorMessage có khi và chỉ khi status là failed",
    path: ["errorMessage"],
  })
  .refine((r) => r.retryNotice === null || r.status === "queued", {
    message: "retryNotice chỉ đi kèm status queued",
    path: ["retryNotice"],
  })
  .meta({ id: "SyncRun" });
export type SyncRun = z.infer<typeof SyncRunSchema>;

/**
 * Thân 429 của `POST /api/sync`: theo khuôn lỗi chung, thêm số giây chờ để giao diện hiện
 * "Thử lại sau 04:12". Header `Retry-After` mang cùng giá trị.
 */
export const SyncCooldownErrorSchema = z
  .object({
    error: z.object({
      code: z.literal("RATE_LIMITED"),
      message: z.string().min(1),
      retryAfterSec: z.number().int().min(1).max(SYNC_COOLDOWN_SEC),
      nextAllowedAt: IsoDateTimeSchema,
    }),
  })
  .meta({ id: "SyncCooldownError" });
export type SyncCooldownError = z.infer<typeof SyncCooldownErrorSchema>;

/**
 * Trạng thái đồng bộ hiện tại của người đang đăng nhập; trả từ `GET /api/sync/status`.
 * Giao diện hỏi lại endpoint này (hoặc `GET /api/sync/:runId`) cho tới khi lần chạy kết thúc.
 */
export const SyncStatusSchema = z
  .object({
    source: SyncSourceSchema,
    /** Lần chạy mới nhất (mọi nguồn kích hoạt: lịch, nút bấm, trước tin sáng); `null` nếu chưa có. */
    latestRun: SyncRunSchema.nullable(),
    /** Thời điểm lần chạy thành công gần nhất kết thúc, cho dòng "Cập nhật lúc 14:02". */
    lastSucceededAt: IsoDateTimeSchema.nullable(),
    cooldownRemainingSec: z.number().int().min(0).max(SYNC_COOLDOWN_SEC),
    nextAllowedAt: IsoDateTimeSchema.nullable(),
  })
  .meta({ id: "SyncStatus" });
export type SyncStatus = z.infer<typeof SyncStatusSchema>;
