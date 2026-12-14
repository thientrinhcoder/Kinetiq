import { z } from "zod";
import { LocalDateSchema } from "./common.js";

// Nhật ký hằng ngày (`/api/me/journal`): mỗi người tự chọn danh mục mục nhật ký (bộ mục có sẵn cộng mục riêng),
// rồi ghi cả một ngày trong một request. Ngày nhật ký là ngày lịch giờ Việt Nam; có dòng entry nghĩa là "có".
// Nhật ký ngày D gắn với Hồi phục sáng D + 1. Mục `sick` (Ốm / mệt) đánh dấu ngày ốm cho công thức điểm.

/** Giới hạn dùng chung cho API, web và ràng buộc database. */
export const JOURNAL_LIMITS = {
  /** Độ dài tối đa tên mục riêng (ký tự). */
  nameMax: 40,
  /** Độ dài tối đa ghi chú của mục kiểu `note` (ký tự). */
  noteMax: 500,
  /** Số mục tối đa mỗi người, gồm cả mục có sẵn và mục đã lưu trữ. */
  itemsMax: 60,
  /** Liều và số lượng: từ `amountMin` tới `amountMax`, tối đa hai chữ số thập phân (cột `numeric(10, 2)`). */
  amountMin: 0.01,
  amountMax: 100_000,
  /** Thang điểm của mục kiểu `scale`, số nguyên. */
  scaleMin: 1,
  scaleMax: 5,
  /** Ghi hoặc sửa được ngày lùi tối đa bao nhiêu ngày so với ngày nhật ký hiện tại. */
  backfillDaysMax: 60,
} as const;

/** Nhóm mục: Thực phẩm chức năng, Hành động, Theo dõi thêm. */
export const JournalCategorySchema = z.enum(["supplement", "activity", "tracking"]).meta({ id: "JournalCategory" });
export type JournalCategory = z.infer<typeof JournalCategorySchema>;

/**
 * Kiểu mục: `check` có/không; `dose` có + liều + đơn vị; `quantity` số + đơn vị; `scale` số nguyên 1–5;
 * `note` chữ tối đa 500 ký tự.
 */
export const JournalItemKindSchema = z
  .enum(["check", "dose", "quantity", "scale", "note"])
  .meta({ id: "JournalItemKind" });
export type JournalItemKind = z.infer<typeof JournalItemKindSchema>;

/** Kiểu mục có liều hoặc số lượng kèm đơn vị; các kiểu khác không có `defaultAmount` và `unit`. */
export const JOURNAL_AMOUNT_KINDS = ["dose", "quantity"] as const satisfies readonly JournalItemKind[];

/** Đơn vị liều và số lượng; mã không dấu, nhãn hiển thị ở `JOURNAL_UNIT_LABELS`. */
export const JournalUnitSchema = z
  .enum(["mg", "g", "mcg", "IU", "ml", "vien", "goi", "tach", "kcal"])
  .meta({ id: "JournalUnit" });
export type JournalUnit = z.infer<typeof JournalUnitSchema>;

/** Nhãn tiếng Việt của từng đơn vị. */
export const JOURNAL_UNIT_LABELS: Record<JournalUnit, string> = {
  mg: "mg",
  g: "g",
  mcg: "mcg",
  IU: "IU",
  ml: "ml",
  vien: "viên",
  goi: "gói",
  tach: "tách",
  kcal: "kcal",
};

/** Mục có liều hoặc số lượng (`dose`, `quantity`). */
export function isJournalAmountKind(kind: JournalItemKind): kind is (typeof JOURNAL_AMOUNT_KINDS)[number] {
  return (JOURNAL_AMOUNT_KINDS as readonly JournalItemKind[]).includes(kind);
}

/**
 * Liều và số lượng từ 0,01 tới 100.000, tối đa hai chữ số thập phân: cột `numeric(10, 2)` làm tròn số lẻ hơn, nên
 * 0,004 sẽ thành 0 và vi phạm CHECK `> 0`; chặn ngay ở hợp đồng để API trả 400 thay vì 500.
 */
const AmountSchema = z
  .number()
  .min(JOURNAL_LIMITS.amountMin)
  .max(JOURNAL_LIMITS.amountMax)
  .multipleOf(JOURNAL_LIMITS.amountMin);
const ScaleValueSchema = z.number().int().min(JOURNAL_LIMITS.scaleMin).max(JOURNAL_LIMITS.scaleMax);
const NoteTextSchema = z.string().trim().min(1).max(JOURNAL_LIMITS.noteMax);
const ItemNameSchema = z.string().trim().min(1, "Tên mục không được để trống").max(JOURNAL_LIMITS.nameMax);

/**
 * Một mục trong danh mục nhật ký của người dùng. `key` là khoá cố định của mục có sẵn (ví dụ `zinc`, `sick`),
 * `null` với mục riêng. `archived` là mục riêng đã "xoá" (lưu trữ), lịch sử giữ nguyên.
 */
export const JournalItemSchema = z
  .object({
    id: z.uuid(),
    key: z.string().nullable(),
    name: z.string(),
    category: JournalCategorySchema,
    kind: JournalItemKindSchema,
    defaultAmount: z.number().nullable(),
    unit: JournalUnitSchema.nullable(),
    enabled: z.boolean(),
    isPrivate: z.boolean(),
    sortOrder: z.number().int(),
    archived: z.boolean(),
  })
  .meta({ id: "JournalItem" });
export type JournalItem = z.infer<typeof JournalItemSchema>;

/** `GET /api/me/journal/items`: mục chưa lưu trữ, theo `sortOrder`. */
export const JournalItemListResponseSchema = z
  .object({ items: z.array(JournalItemSchema) })
  .meta({ id: "JournalItemListResponse" });
export type JournalItemListResponse = z.infer<typeof JournalItemListResponseSchema>;

/**
 * `POST /api/me/journal/items`: thêm mục riêng. Kiểu `dose` và `quantity` cần đơn vị, liều mặc định tuỳ chọn;
 * kiểu khác không có liều và đơn vị.
 */
export const CreateJournalItemRequestSchema = z
  .object({
    name: ItemNameSchema,
    category: JournalCategorySchema,
    kind: JournalItemKindSchema,
    defaultAmount: AmountSchema.nullable().optional(),
    unit: JournalUnitSchema.nullable().optional(),
    enabled: z.boolean().optional(),
    isPrivate: z.boolean().optional(),
  })
  .strict()
  .superRefine((body, ctx) => {
    const hasAmount = body.defaultAmount !== undefined && body.defaultAmount !== null;
    const hasUnit = body.unit !== undefined && body.unit !== null;
    if (isJournalAmountKind(body.kind)) {
      if (!hasUnit) ctx.addIssue({ code: "custom", path: ["unit"], message: "Cần chọn đơn vị cho mục có liều hoặc số lượng" });
      return;
    }
    if (hasAmount) ctx.addIssue({ code: "custom", path: ["defaultAmount"], message: "Kiểu mục này không có liều" });
    if (hasUnit) ctx.addIssue({ code: "custom", path: ["unit"], message: "Kiểu mục này không có đơn vị" });
  })
  .meta({ id: "CreateJournalItemRequest" });
export type CreateJournalItemRequest = z.infer<typeof CreateJournalItemRequestSchema>;

/**
 * `PATCH /api/me/journal/items/:id`: sửa một phần, cần ít nhất một trường. Liều, đơn vị có khớp kiểu mục không
 * thì API kiểm theo mục đang lưu (đổi tên chỉ với mục riêng; đổi nhóm, kiểu chỉ khi mục chưa có entry).
 */
export const UpdateJournalItemRequestSchema = z
  .object({
    name: ItemNameSchema,
    category: JournalCategorySchema,
    kind: JournalItemKindSchema,
    defaultAmount: AmountSchema.nullable(),
    unit: JournalUnitSchema.nullable(),
    enabled: z.boolean(),
    isPrivate: z.boolean(),
  })
  .partial()
  .strict()
  .refine((body) => Object.values(body).some((v) => v !== undefined), { message: "Cần ít nhất một trường để sửa" })
  .meta({ id: "UpdateJournalItemRequest" });
export type UpdateJournalItemRequest = z.infer<typeof UpdateJournalItemRequestSchema>;

/** `PUT /api/me/journal/items/order`: thứ tự mới theo danh sách id, không trùng. */
export const ReorderJournalItemsRequestSchema = z
  .object({
    ids: z
      .array(z.uuid())
      .min(1)
      .max(JOURNAL_LIMITS.itemsMax)
      .refine((ids) => new Set(ids).size === ids.length, { message: "Danh sách mục bị trùng" }),
  })
  .strict()
  .meta({ id: "ReorderJournalItemsRequest" });
export type ReorderJournalItemsRequest = z.infer<typeof ReorderJournalItemsRequestSchema>;

/** Một entry đã lưu: có dòng nghĩa là "có". Trường không thuộc kiểu mục là `null`. */
export const JournalEntrySchema = z
  .object({
    itemId: z.uuid(),
    amount: z.number().nullable(),
    unit: JournalUnitSchema.nullable(),
    value: ScaleValueSchema.nullable(),
    text: z.string().max(JOURNAL_LIMITS.noteMax).nullable(),
  })
  .meta({ id: "JournalEntry" });
export type JournalEntry = z.infer<typeof JournalEntrySchema>;

/**
 * Một entry gửi lên khi ghi ngày. Khớp kiểu mục do API kiểm: `check` không có giá trị; `dose` có thể có
 * `amount`/`unit` (bỏ trống thì lấy mặc định); `quantity` bắt buộc `amount`; `scale` bắt buộc `value`;
 * `note` bắt buộc `text`.
 */
export const JournalEntryInputSchema = z
  .object({
    itemId: z.uuid(),
    amount: AmountSchema.nullable().optional(),
    unit: JournalUnitSchema.nullable().optional(),
    value: ScaleValueSchema.nullable().optional(),
    text: NoteTextSchema.nullable().optional(),
  })
  .strict()
  .meta({ id: "JournalEntryInput" });
export type JournalEntryInput = z.infer<typeof JournalEntryInputSchema>;

/** `empty`: chưa có gì; `filled`: đã ghi (có thể không tích mục nào); `skipped`: người dùng bỏ qua ngày này. */
export const JournalDayStatusSchema = z.enum(["empty", "filled", "skipped"]).meta({ id: "JournalDayStatus" });
export type JournalDayStatus = z.infer<typeof JournalDayStatusSchema>;

/** Nhật ký một ngày; ngày `empty` hoặc `skipped` có `entries` rỗng. */
export const JournalDaySchema = z
  .object({ date: LocalDateSchema, status: JournalDayStatusSchema, entries: z.array(JournalEntrySchema) })
  .meta({ id: "JournalDay" });
export type JournalDay = z.infer<typeof JournalDaySchema>;

/** `GET /api/me/journal/days?from&to`: lịch sử, mỗi ngày trong khoảng một phần tử, ngày chưa ghi là `empty`. */
export const JournalDayListResponseSchema = z
  .object({ days: z.array(JournalDaySchema) })
  .meta({ id: "JournalDayListResponse" });
export type JournalDayListResponse = z.infer<typeof JournalDayListResponseSchema>;

/**
 * `PUT /api/me/journal/days/:date`: thay cả ngày; mỗi mục xuất hiện tối đa một lần, mảng rỗng là "không có gì".
 * Chỉ thay entry của mục chưa lưu trữ: entry cũ của mục riêng đã lưu trữ (không còn trong danh mục nên form không
 * gửi lên) được giữ nguyên. Gửi entry cho mục đã lưu trữ thì 400.
 */
export const PutJournalDayRequestSchema = z
  .object({
    entries: z
      .array(JournalEntryInputSchema)
      .max(JOURNAL_LIMITS.itemsMax)
      .refine((entries) => new Set(entries.map((e) => e.itemId)).size === entries.length, {
        message: "Mỗi mục chỉ được ghi một lần trong ngày",
      }),
  })
  .strict()
  .meta({ id: "PutJournalDayRequest" });
export type PutJournalDayRequest = z.infer<typeof PutJournalDayRequestSchema>;

/** Giờ trong ngày dạng `HH:MM` (00:00–23:59). */
export const JournalTimeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ phải có dạng HH:MM, từ 00:00 tới 23:59");

/** Khoảng chọn giờ nhắc: 18:00–23:30, bước 15 phút. */
export const JOURNAL_REMINDER = { earliest: "18:00", latest: "23:30", stepMinutes: 15 } as const;

export const JOURNAL_REMINDER_TIME_MESSAGE = `Giờ nhắc phải từ ${JOURNAL_REMINDER.earliest} đến ${JOURNAL_REMINDER.latest}, theo bước ${JOURNAL_REMINDER.stepMinutes} phút (ví dụ 21:45).`;

const minutesOfDay = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Giờ `HH:MM` chọn được cho lời nhắc: trong khoảng `JOURNAL_REMINDER` và đúng bước 15 phút. */
export function isJournalReminderTime(time: string): boolean {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
  const minutes = minutesOfDay(time);
  return (
    minutes >= minutesOfDay(JOURNAL_REMINDER.earliest) &&
    minutes <= minutesOfDay(JOURNAL_REMINDER.latest) &&
    minutes % JOURNAL_REMINDER.stepMinutes === 0
  );
}

/**
 * Cài đặt nhật ký: giờ nhắc (mặc định 22:00, giờ Việt Nam) và có tự hiện form hay không (mặc định bật). Schema đọc
 * nhận mọi giờ `HH:MM` để dòng đã lưu trước khi có khoảng 18:00–23:30 vẫn đọc được; schema ghi mới giới hạn khoảng.
 */
export const JournalSettingsSchema = z
  .object({ reminderTime: JournalTimeOfDaySchema, autoPrompt: z.boolean() })
  .meta({ id: "JournalSettings" });
export type JournalSettings = z.infer<typeof JournalSettingsSchema>;

/** `PUT /api/me/journal/settings`: thay cả hai cài đặt; giờ nhắc 18:00–23:30, bước 15 phút. */
export const PutJournalSettingsRequestSchema = z
  .object({
    reminderTime: JournalTimeOfDaySchema.refine(isJournalReminderTime, { message: JOURNAL_REMINDER_TIME_MESSAGE }),
    autoPrompt: z.boolean(),
  })
  .strict()
  .meta({ id: "PutJournalSettingsRequest" });
export type PutJournalSettingsRequest = z.infer<typeof PutJournalSettingsRequestSchema>;

/** Mặc định khi người dùng chưa có dòng `notification_prefs`. */
export const DEFAULT_JOURNAL_SETTINGS: JournalSettings = { reminderTime: "22:00", autoPrompt: true };

/**
 * `GET /api/me/journal/prompt`: `evening` là form cuối ngày (từ giờ nhắc tới 03:59 sáng hôm sau), `backfill`
 * là thẻ điền bù ngày hôm qua (từ 04:00 tới giờ nhắc); `null` khi không cần hiện gì.
 */
export const JournalPromptSchema = z
  .object({ kind: z.enum(["evening", "backfill"]), date: LocalDateSchema })
  .nullable()
  .meta({ id: "JournalPrompt" });
export type JournalPrompt = z.infer<typeof JournalPromptSchema>;
