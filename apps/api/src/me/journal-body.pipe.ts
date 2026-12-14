import { HttpStatus, type PipeTransform } from "@nestjs/common";
import {
  CreateJournalItemRequestSchema,
  JOURNAL_LIMITS,
  JOURNAL_REMINDER_TIME_MESSAGE,
  LocalDateSchema,
  PutJournalDayRequestSchema,
  PutJournalSettingsRequestSchema,
  ReorderJournalItemsRequestSchema,
  UpdateJournalItemRequestSchema,
} from "@kinetiq/contracts";
import { z } from "zod";
import { ApiException } from "../common/api-exception.js";
import { shiftDate } from "../today/today-date.js";

/** Lịch sử nhật ký đọc tối đa bao nhiêu ngày một lần (gồm hai đầu). */
export const JOURNAL_RANGE_DAYS_MAX = 62;

const amountRange =
  `từ ${JOURNAL_LIMITS.amountMin.toLocaleString("vi-VN")} đến ${JOURNAL_LIMITS.amountMax.toLocaleString("vi-VN")}, ` +
  "tối đa hai chữ số thập phân";

/** Câu tiếng Việt cho từng trường của thân các route `/api/me/journal`. */
export const JOURNAL_FIELD_MESSAGES: Readonly<Record<string, string>> = {
  name: `Tên mục phải có từ 1 đến ${JOURNAL_LIMITS.nameMax} ký tự.`,
  category: "Nhóm chỉ nhận supplement, activity hoặc tracking.",
  kind: "Kiểu mục chỉ nhận check, dose, quantity, scale hoặc note.",
  defaultAmount: `Liều mặc định phải ${amountRange}, hoặc null.`,
  amount: `Liều hoặc số lượng phải ${amountRange}.`,
  unit: "Đơn vị chỉ nhận mg, g, mcg, IU, ml, vien, goi, tach hoặc kcal.",
  enabled: "Bật hay tắt phải là true hoặc false.",
  isPrivate: "Riêng tư phải là true hoặc false.",
  ids: `Danh sách mục phải có từ 1 đến ${JOURNAL_LIMITS.itemsMax} mã mục hợp lệ.`,
  itemId: "Mã mục không hợp lệ.",
  value: `Thang điểm phải là số nguyên từ ${JOURNAL_LIMITS.scaleMin} đến ${JOURNAL_LIMITS.scaleMax}.`,
  text: `Ghi chú phải có từ 1 đến ${JOURNAL_LIMITS.noteMax} ký tự.`,
  entries: `Danh sách mục đã ghi phải là mảng, tối đa ${JOURNAL_LIMITS.itemsMax} mục.`,
  reminderTime: JOURNAL_REMINDER_TIME_MESSAGE,
  autoPrompt: "Tự hiện form phải là true hoặc false.",
};

export const JOURNAL_NOT_OBJECT_MESSAGE = "Thân yêu cầu phải là một đối tượng JSON.";
export const JOURNAL_UNKNOWN_FIELD_MESSAGE = "Trường này không nhận.";
export const JOURNAL_DATE_MESSAGE = "Ngày phải có dạng YYYY-MM-DD, ví dụ 2026-12-14.";
export const JOURNAL_RANGE_MESSAGE = `Khoảng ngày cần from và to dạng YYYY-MM-DD, from không sau to, tối đa ${JOURNAL_RANGE_DAYS_MAX} ngày.`;
export const JOURNAL_ITEM_NOT_FOUND_MESSAGE = "Không tìm thấy mục nhật ký này.";

/** Lỗi 400 `VALIDATION_FAILED` với câu tiếng Việt cho từng trường. */
export function journalBadRequest(details: Array<{ path: string; message: string }>): ApiException {
  return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Dữ liệu gửi lên không hợp lệ.", details);
}

/**
 * Đổi vấn đề Zod của thân nhật ký sang câu tiếng Việt. Lỗi ở một entry có tiền tố "Mục thứ N: " (N tính từ 1);
 * ràng buộc chéo của hợp đồng (`custom`) giữ nguyên câu của hợp đồng.
 */
export function journalValidationException(issues: readonly z.core.$ZodIssue[]): ApiException {
  const seen = new Set<string>();
  return journalBadRequest(
    issues
      .flatMap((issue) => {
      const prefix = issue.path[0] === "entries" && typeof issue.path[1] === "number" ? `Mục thứ ${issue.path[1] + 1}: ` : "";
      const base = issue.path.map(String);
      if (issue.code === "unrecognized_keys") {
        return issue.keys.map((key) => ({ path: [...base, key].join("."), message: `${prefix}${JOURNAL_UNKNOWN_FIELD_MESSAGE}` }));
      }
      const field = typeof issue.path[issue.path.length - 1] === "string" ? String(issue.path[issue.path.length - 1]) : "";
      const message =
        issue.code === "custom"
          ? issue.message
          : (JOURNAL_FIELD_MESSAGES[field] ?? (issue.path.length === 0 ? JOURNAL_NOT_OBJECT_MESSAGE : issue.message));
      return [{ path: base.join("."), message: `${prefix}${message}` }];
      })
      // Một giá trị vi phạm nhiều kiểm tra cùng trường (ví dụ 0,001 vừa nhỏ hơn 0,01 vừa lẻ quá hai chữ số) chỉ báo một câu.
      .filter((detail) => {
        const key = `${detail.path}\u0000${detail.message}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      }),
  );
}

/** Kiểm thân bằng một schema của hợp đồng nhật ký; trường lạ (như `userId`) là 400. */
export class JournalBodyPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw journalValidationException(result.error.issues);
  }
}

export const createJournalItemBody = () => new JournalBodyPipe(CreateJournalItemRequestSchema);
export const updateJournalItemBody = () => new JournalBodyPipe(UpdateJournalItemRequestSchema);
export const reorderJournalItemsBody = () => new JournalBodyPipe(ReorderJournalItemsRequestSchema);
export const putJournalDayBody = () => new JournalBodyPipe(PutJournalDayRequestSchema);
export const putJournalSettingsBody = () => new JournalBodyPipe(PutJournalSettingsRequestSchema);

/** Kiểm tham số `:date`: ngày có thật dạng `YYYY-MM-DD`. Khoảng ngày được ghi do service kiểm. */
export class JournalDateParamPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = LocalDateSchema.safeParse(value);
    if (result.success) return result.data;
    throw journalBadRequest([{ path: "date", message: JOURNAL_DATE_MESSAGE }]);
  }
}

/** Kiểm tham số `:id` của mục: không phải UUID thì 404 như mục không có (không lộ mục có tồn tại hay không). */
export class JournalItemIdParamPipe implements PipeTransform<unknown, string> {
  transform(value: unknown): string {
    const result = z.uuid().safeParse(value);
    if (result.success) return result.data;
    throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", JOURNAL_ITEM_NOT_FOUND_MESSAGE);
  }
}

export interface JournalDateRange {
  from: string;
  to: string;
}

/** Kiểm query `?from&to` của lịch sử: hai ngày hợp lệ, `from` không sau `to`, tối đa 62 ngày. */
export class JournalRangeQueryPipe implements PipeTransform<unknown, JournalDateRange> {
  transform(value: unknown): JournalDateRange {
    const query = (value ?? {}) as Record<string, unknown>;
    const from = LocalDateSchema.safeParse(query.from);
    const to = LocalDateSchema.safeParse(query.to);
    if (!from.success || !to.success || from.data > to.data || shiftDate(from.data, JOURNAL_RANGE_DAYS_MAX - 1) < to.data) {
      throw journalBadRequest([{ path: "from", message: JOURNAL_RANGE_MESSAGE }]);
    }
    return { from: from.data, to: to.data };
  }
}
