import { z } from "zod";
import { IsoDateTimeSchema } from "./common.js";
import { SyncSourceSchema } from "./sync.js";

/**
 * Trạng thái kết nối một nguồn dữ liệu của người dùng.
 * - `not_connected`: chưa dán key (không có dòng `source_connections`).
 * - `unverified`: đã lưu key, chưa kiểm tra xong.
 * - `active`: lần kiểm tra hoặc đồng bộ gần nhất thành công.
 * - `invalid`: Garmin từ chối key ngay khi dán hoặc khi kiểm tra (key sai).
 * - `needs_reauth`: key từng chạy nhưng nay hết hạn hoặc bị thu hồi; dừng đồng bộ tới khi nhập lại.
 */
export const SourceConnectionStatusSchema = z
  .enum(["not_connected", "unverified", "active", "invalid", "needs_reauth"])
  .meta({ id: "SourceConnectionStatus" });
export type SourceConnectionStatus = z.infer<typeof SourceConnectionStatusSchema>;

/** Mã lỗi kết nối ổn định; giao diện ánh xạ mã sang lời và cách khắc phục. */
export const SourceErrorCodeSchema = z
  .enum(["INVALID_KEY", "KEY_EXPIRED", "RATE_LIMITED", "UPSTREAM_UNAVAILABLE"])
  .meta({ id: "SourceErrorCode" });
export type SourceErrorCode = z.infer<typeof SourceErrorCodeSchema>;

/** Độ dài key Personal API hợp lệ về mặt hình thức (chưa nói key đúng hay sai). */
export const GARMIN_API_KEY_MIN_LENGTH = 20;
export const GARMIN_API_KEY_MAX_LENGTH = 512;

/** Thân `PUT /api/sources/garmin`: dán key mới (thay key cũ nếu có). */
export const GarminConnectRequestSchema = z
  .object({
    apiKey: z
      .string()
      .trim()
      .min(GARMIN_API_KEY_MIN_LENGTH, "Key quá ngắn, hãy chép lại toàn bộ key từ Garmin Connect.")
      .max(GARMIN_API_KEY_MAX_LENGTH, "Key quá dài, hãy chép lại đúng key từ Garmin Connect."),
  })
  .meta({ id: "GarminConnectRequest" });
export type GarminConnectRequest = z.infer<typeof GarminConnectRequestSchema>;

export const HistoryBackfillStatusSchema = z
  .enum(["pending", "running", "done", "failed"])
  .meta({ id: "HistoryBackfillStatus" });
export type HistoryBackfillStatus = z.infer<typeof HistoryBackfillStatusSchema>;

/** Tiến độ nạp lịch sử lần đầu; `null` khi chưa kết nối. */
export const HistoryBackfillSchema = z
  .object({
    status: HistoryBackfillStatusSchema,
    daysLoaded: z.number().int().min(0),
    daysTotal: z.number().int().min(1),
    /** Lời tiếng Việt của lần nạp lỗi gần nhất (ví dụ key hết hạn giữa chừng); `null` khi không lỗi. */
    lastError: z.string().min(1).nullable().default(null),
  })
  .refine((b) => b.daysLoaded <= b.daysTotal, {
    message: "daysLoaded không vượt daysTotal",
    path: ["daysLoaded"],
  })
  .meta({ id: "HistoryBackfill" });
export type HistoryBackfill = z.infer<typeof HistoryBackfillSchema>;

/** Kết nối nguồn của người đang đăng nhập; trả từ `GET /api/sources/garmin`. Không bao giờ chứa key. */
export const SourceConnectionSchema = z
  .object({
    source: SyncSourceSchema,
    status: SourceConnectionStatusSchema,
    lastCheckedAt: IsoDateTimeSchema.nullable(),
    lastSyncedAt: IsoDateTimeSchema.nullable(),
    errorCode: SourceErrorCodeSchema.nullable(),
    historyBackfill: HistoryBackfillSchema.nullable(),
  })
  .meta({ id: "SourceConnection" });
export type SourceConnection = z.infer<typeof SourceConnectionSchema>;

/**
 * Kết quả "Kiểm tra kết nối"; trả từ `PUT /api/sources/garmin` (kiểm tra ngay sau khi lưu) và
 * `POST /api/sources/garmin/check`. `ok = false` vẫn là HTTP 200: key sai là kết quả, không phải lỗi gọi.
 */
export const ConnectionCheckResultSchema = z
  .object({
    ok: z.boolean(),
    errorCode: SourceErrorCodeSchema.nullable(),
    /** Lời tiếng Việt kèm cách khắc phục; `null` khi `ok`. */
    message: z.string().min(1).nullable(),
    /** Số giây Garmin yêu cầu chờ; chỉ có khi `errorCode` là `RATE_LIMITED` và Garmin trả `Retry-After`. */
    retryAfterSec: z.number().int().min(1).nullable().default(null),
    checkedAt: IsoDateTimeSchema,
    connection: SourceConnectionSchema,
  })
  .refine((r) => r.ok === (r.errorCode === null) && r.ok === (r.message === null), {
    message: "errorCode và message có khi và chỉ khi ok = false",
    path: ["errorCode"],
  })
  .refine((r) => r.retryAfterSec === null || r.errorCode === "RATE_LIMITED", {
    message: "retryAfterSec chỉ đi kèm RATE_LIMITED",
    path: ["retryAfterSec"],
  })
  .meta({ id: "ConnectionCheckResult" });
export type ConnectionCheckResult = z.infer<typeof ConnectionCheckResultSchema>;
