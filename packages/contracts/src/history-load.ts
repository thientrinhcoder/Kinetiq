import { z } from "zod";
import { LocalDateSchema, IsoDateTimeSchema } from "./common.js";
import { SyncSourceSchema } from "./sync.js";

/** Số ngày tính lùi từ hôm nay của mỗi lựa chọn nạp thêm lịch sử. */
export const HISTORY_LOAD_RANGE_DAYS = { "3m": 90, "1y": 365, "2y": 730 } as const;
export const HISTORY_LOAD_RANGES = ["3m", "1y", "2y"] as const;

export const HistoryLoadRangeSchema = z.enum(HISTORY_LOAD_RANGES, { error: "Chỉ nhận 3m, 1y hoặc 2y." }).meta({ id: "HistoryLoadRange" });
export type HistoryLoadRange = z.infer<typeof HistoryLoadRangeSchema>;

/** Thân `POST /api/sources/garmin/history`. */
export const HistoryLoadRequestSchema = z.object({ range: HistoryLoadRangeSchema }).meta({ id: "HistoryLoadRequest" });
export type HistoryLoadRequest = z.infer<typeof HistoryLoadRequestSchema>;

/** `pending`: chờ phần kế tiếp ở `nextRunAt`. `paused`, `cancelled`: người dùng dừng, dữ liệu đã nạp giữ nguyên. */
export const HistoryLoadStatusSchema = z
  .enum(["pending", "running", "paused", "cancelled", "done", "failed"])
  .meta({ id: "HistoryLoadStatus" });
export type HistoryLoadStatus = z.infer<typeof HistoryLoadStatusSchema>;

/** Lần nạp thêm lịch sử gần nhất. Cửa sổ `[from, to]` nạp từ ngày mới nhất về ngày cũ nhất. */
export const HistoryLoadSchema = z
  .object({
    status: HistoryLoadStatusSchema,
    from: LocalDateSchema,
    to: LocalDateSchema,
    daysLoaded: z.number().int().min(0),
    daysTotal: z.number().int().min(1),
    /** Dừng vì Garmin không còn dữ liệu cũ hơn, trước khi tới `from`. */
    sourceExhausted: z.boolean(),
    nextRunAt: IsoDateTimeSchema.nullable(),
    /** Lời tiếng Việt khi phải chờ hoặc đã dừng vì lỗi; `null` khi không lỗi. */
    lastError: z.string().min(1).nullable(),
    startedAt: IsoDateTimeSchema.nullable(),
    finishedAt: IsoDateTimeSchema.nullable(),
  })
  .refine((l) => l.daysLoaded <= l.daysTotal, { message: "daysLoaded không vượt daysTotal", path: ["daysLoaded"] })
  .meta({ id: "HistoryLoad" });
export type HistoryLoad = z.infer<typeof HistoryLoadSchema>;

/** Một lựa chọn còn cũ hơn phần đã nạp, kèm ước tính để người dùng biết trước khi bấm. */
export const HistoryLoadOptionSchema = z
  .object({
    range: HistoryLoadRangeSchema,
    from: LocalDateSchema,
    /** Số ngày còn phải nạp. */
    days: z.number().int().min(1),
    /** Tổng phút gọi Garmin ước tính. */
    estimatedMinutes: z.number().int().min(1),
    /** Số đêm ước tính sau phần chạy ngay; 0 khi phần chạy ngay là đủ. */
    estimatedNights: z.number().int().min(0),
  })
  .meta({ id: "HistoryLoadOption" });
export type HistoryLoadOption = z.infer<typeof HistoryLoadOptionSchema>;

/** Lịch sử đã có và khả năng nạp thêm; trả từ mọi route `/api/sources/garmin/history`. */
export const GarminHistorySchema = z
  .object({
    source: SyncSourceSchema,
    /** Ngày cũ nhất đã nạp; `null` khi lần nạp đầu chưa xong. */
    loadedFrom: LocalDateSchema.nullable(),
    /** Vì sao chưa nạp thêm được: chưa kết nối (hoặc key hỏng), lần nạp đầu chưa xong. `null` khi nạp được. */
    blockedBy: z.enum(["not_connected", "initial_load"]).nullable(),
    options: z.array(HistoryLoadOptionSchema),
    load: HistoryLoadSchema.nullable(),
  })
  .meta({ id: "GarminHistory" });
export type GarminHistory = z.infer<typeof GarminHistorySchema>;
