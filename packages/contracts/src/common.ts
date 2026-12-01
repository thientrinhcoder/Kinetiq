import { z } from "zod";

/** Múi giờ mặc định của sản phẩm. */
export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

/** Thời điểm ISO 8601 bắt buộc có độ lệch múi giờ, ví dụ `2026-12-01T06:45:00+07:00`. */
export const IsoDateTimeSchema = z.iso.datetime({ offset: true });

/** Ngày lịch theo giờ địa phương, dạng `YYYY-MM-DD`. */
export const LocalDateSchema = z.iso.date();
