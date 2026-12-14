import {
  JOURNAL_LIMITS,
  JOURNAL_UNIT_LABELS,
  type ErrorDetail,
  type JournalCategory,
  type JournalDay,
  type JournalEntry,
  type JournalEntryInput,
  type JournalItem,
  type JournalItemKind,
  type JournalUnit,
  type PutJournalDayRequest,
} from "@kinetiq/contracts";
import { isApiClientError } from "@/lib/api";
import { formatLabValue, getVnDateParts, parseDecimalInput, WEEKDAY_LABELS } from "@/lib/format";

// Logic thuần của nhật ký hằng ngày: ngày nhật ký, nhóm mục, giá trị form, request PUT, tóm tắt ngày.
// Ngày nhật ký là ngày lịch giờ Việt Nam; từ 00:00 tới 03:59 vẫn ghi cho hôm qua.

export const JOURNAL_CATEGORIES: readonly JournalCategory[] = ["supplement", "activity", "tracking"];

export const JOURNAL_CATEGORY_LABELS: Record<JournalCategory, string> = {
  supplement: "Thực phẩm chức năng",
  activity: "Hành động",
  tracking: "Theo dõi thêm",
};

/** Cách ghi viết thường, dùng trong mô tả tấm sửa mục: "Thực phẩm chức năng · có kèm liều". */
export const JOURNAL_KIND_LABELS: Record<JournalItemKind, string> = {
  check: "có / không",
  dose: "có kèm liều",
  quantity: "số lượng",
  scale: "thang 1–5",
  note: "ghi chú chữ",
};

/** Khoá mục `Ốm / mệt`: luôn đứng đầu tóm tắt, có dòng giải thích khi được tích. */
export const SICK_ITEM_KEY = "sick";

/** Giờ trong ngày bắt đầu ngày nhật ký mới (04:00). */
const JOURNAL_DAY_START_HOUR = 4;
const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad2 = (value: number) => String(value).padStart(2, "0");

function parseDateKey(date: string): { year: number; month: number; day: number } | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return null;
  return { year, month, day };
}

/** Cộng `days` ngày vào khoá ngày `YYYY-MM-DD`. */
export function addDaysToDate(date: string, days: number): string {
  const parts = parseDateKey(date);
  if (!parts) throw new RangeError(`Ngày không hợp lệ: ${date}`);
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day) + days * DAY_MS);
  return `${shifted.getUTCFullYear()}-${pad2(shifted.getUTCMonth() + 1)}-${pad2(shifted.getUTCDate())}`;
}

/** Ngày nhật ký hiện tại theo giờ Việt Nam: từ 00:00 tới 03:59 vẫn là hôm qua. */
export function currentJournalDate(now: Date = new Date()): string {
  const { year, month, day, hour } = getVnDateParts(now);
  const today = `${year}-${pad2(month)}-${pad2(day)}`;
  return hour < JOURNAL_DAY_START_HOUR ? addDaysToDate(today, -1) : today;
}

/** `?ngay=`: giữ khi đúng dạng, không ở tương lai và lùi không quá 60 ngày; còn lại là ngày nhật ký hiện tại. */
export function resolveJournalDate(raw: string | string[] | undefined, journalDate: string): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !parseDateKey(value)) return journalDate;
  if (value > journalDate || value < addDaysToDate(journalDate, -JOURNAL_LIMITS.backfillDaysMax)) return journalDate;
  return value;
}

/** `14/12/2026`. */
export function fullDate(date: string): string {
  const parts = parseDateKey(date);
  return parts ? `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}` : date;
}

/** `14/12`. */
export function shortDate(date: string): string {
  const parts = parseDateKey(date);
  return parts ? `${pad2(parts.day)}/${pad2(parts.month)}` : date;
}

/** `Thứ Bảy, 12/12`. */
export function weekdayDateLabel(date: string): string {
  const parts = parseDateKey(date);
  if (!parts) return date;
  const utcWeekday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day)).getUTCDay();
  const label = WEEKDAY_LABELS[(utcWeekday + 6) % 7];
  return `${label}, ${shortDate(date)}`;
}

function minutesOf(time: string): number {
  const [hour = "0", minute = "0"] = time.split(":");
  return Number(hour) * 60 + Number(minute);
}

/** Tiêu đề form theo ngày đang ghi và giờ hiện tại (giờ Việt Nam). */
export function journalFormTitle({
  date,
  journalDate,
  reminderTime,
  now = new Date(),
}: {
  date: string;
  journalDate: string;
  reminderTime: string;
  now?: Date;
}): string {
  if (date !== journalDate) return `Nhật ký ngày ${fullDate(date)}`;
  const { hour, minute } = getVnDateParts(now);
  if (hour < JOURNAL_DAY_START_HOUR) return `Nhật ký tối qua · ${fullDate(date)}`;
  return hour * 60 + minute >= minutesOf(reminderTime)
    ? `Nhật ký tối nay · ${fullDate(date)}`
    : `Nhật ký hôm nay · ${fullDate(date)}`;
}

export interface JournalItemGroup {
  category: JournalCategory;
  label: string;
  items: JournalItem[];
}

/** Ba nhóm theo thứ tự cố định, trong nhóm theo `sortOrder`. `skipEmpty` bỏ nhóm không có mục. */
export function groupJournalItems(items: readonly JournalItem[], { skipEmpty = false } = {}): JournalItemGroup[] {
  const groups = JOURNAL_CATEGORIES.map((category) => ({
    category,
    label: JOURNAL_CATEGORY_LABELS[category],
    items: items.filter((i) => i.category === category).sort((a, b) => a.sortOrder - b.sortOrder),
  }));
  return skipEmpty ? groups.filter((g) => g.items.length > 0) : groups;
}

/** Thứ tự hiển thị phẳng: nhóm rồi `sortOrder`. */
export function orderedJournalItems(items: readonly JournalItem[]): JournalItem[] {
  return groupJournalItems(items).flatMap((g) => g.items);
}

/**
 * Mục hiện trong form: mục đang bật, cộng mục đã tắt nhưng ngày đó (hoặc ngày dùng lại) có ghi, để lưu lại ngày
 * cũ không làm mất entry của mục vừa tắt.
 */
export function visibleFormItems(items: readonly JournalItem[], entries: readonly JournalEntry[]): JournalItem[] {
  const logged = new Set(entries.map((e) => e.itemId));
  return orderedJournalItems(items.filter((i) => !i.archived && (i.enabled || logged.has(i.id))));
}

const DEFAULT_ENABLED_KEYS = ["coffee", "alcohol", "stretching", SICK_ITEM_KEY];

/** Người dùng chưa đụng tới danh mục: không có mục riêng, mục bật đúng bằng bộ bật sẵn. */
export function isDefaultPresetSelection(items: readonly JournalItem[]): boolean {
  if (items.some((i) => i.key === null)) return false;
  const enabled = items.filter((i) => i.enabled).map((i) => i.key ?? "");
  return enabled.length === DEFAULT_ENABLED_KEYS.length && DEFAULT_ENABLED_KEYS.every((key) => enabled.includes(key));
}

/** Giá trị một mục trên form. Trường không thuộc kiểu mục để mặc định. */
export interface JournalFieldValue {
  /** `check`, `dose`: ô tích. */
  checked: boolean;
  /** `dose`: liều của chip (mặc định từ danh mục). */
  amount: number | null;
  unit: JournalUnit | null;
  /** `quantity`: chữ người dùng gõ. */
  amountText: string;
  /** `scale`: 1–5 hoặc `null`. */
  value: number | null;
  /** `note`. */
  text: string;
}

export type JournalFormValues = Record<string, JournalFieldValue>;
export type JournalFormErrors = Record<string, string>;

/** Số sang chữ trong ô nhập: `1800`, `2,5`. */
export function amountToInput(value: number): string {
  return String(value).replace(".", ",");
}

/** Dựng giá trị form từ danh mục và entry của ngày (hoặc ngày dùng lại). */
export function buildFormValues(items: readonly JournalItem[], entries: readonly JournalEntry[]): JournalFormValues {
  const byItem = new Map(entries.map((e) => [e.itemId, e]));
  const values: JournalFormValues = {};
  for (const item of items) {
    const logged = byItem.get(item.id);
    const amount = logged?.amount ?? null;
    values[item.id] = {
      checked: logged !== undefined,
      amount: item.kind === "dose" ? (amount ?? item.defaultAmount) : null,
      unit: logged?.unit ?? item.unit,
      amountText: item.kind === "quantity" && amount !== null ? amountToInput(amount) : "",
      value: logged?.value ?? null,
      text: logged?.text ?? "",
    };
  }
  return values;
}

/** Đổi liều của ngày trên chip: mục tự được tích; không đụng liều mặc định của danh mục. */
export function setDose(
  values: JournalFormValues,
  itemId: string,
  amount: number,
  unit: JournalUnit | null,
): JournalFormValues {
  const current = values[itemId];
  if (!current) return values;
  return { ...values, [itemId]: { ...current, checked: true, amount, unit } };
}

export const DOSE_RANGE_MESSAGE = "Liều phải lớn hơn 0 và không quá 100.000.";
export const QUANTITY_MESSAGE = "Nhập số lớn hơn 0.";
export const QUANTITY_MAX_MESSAGE = "Số không quá 100.000.";
export const NOTE_MAX_MESSAGE = "Ghi chú tối đa 500 ký tự.";

const roundTo2 = (value: number) => Math.round(value * 100) / 100;

/** Đọc số liều hoặc số lượng: trả số đã làm tròn 2 chữ số, hoặc câu lỗi. `null` khi ô trống. */
export function parseAmount(text: string, kind: "dose" | "quantity"): { value: number | null } | { error: string } {
  const parsed = parseDecimalInput(text);
  if (parsed === null) return { value: null };
  if (Number.isNaN(parsed) || parsed <= 0) return { error: kind === "dose" ? DOSE_RANGE_MESSAGE : QUANTITY_MESSAGE };
  const value = roundTo2(parsed);
  if (value <= 0) return { error: kind === "dose" ? DOSE_RANGE_MESSAGE : QUANTITY_MESSAGE };
  if (value > JOURNAL_LIMITS.amountMax) return { error: kind === "dose" ? DOSE_RANGE_MESSAGE : QUANTITY_MAX_MESSAGE };
  return { value };
}

export type BuildPutResult = { ok: true; request: PutJournalDayRequest } | { ok: false; errors: JournalFormErrors };

/** Form sang thân `PUT /me/journal/days/:date`: chỉ gửi mục có giá trị; mảng rỗng là "không có gì". */
export function buildPutRequest(items: readonly JournalItem[], values: JournalFormValues): BuildPutResult {
  const entries: JournalEntryInput[] = [];
  const errors: JournalFormErrors = {};
  for (const item of orderedJournalItems(items)) {
    const field = values[item.id];
    if (!field) continue;
    switch (item.kind) {
      case "check":
        if (field.checked) entries.push({ itemId: item.id });
        break;
      case "dose":
        if (!field.checked) break;
        if (field.amount === null) entries.push({ itemId: item.id });
        else if (field.amount <= 0 || field.amount > JOURNAL_LIMITS.amountMax) errors[item.id] = DOSE_RANGE_MESSAGE;
        else entries.push({ itemId: item.id, amount: field.amount, unit: field.unit });
        break;
      case "quantity": {
        const parsed = parseAmount(field.amountText, "quantity");
        if ("error" in parsed) errors[item.id] = parsed.error;
        else if (parsed.value !== null) entries.push({ itemId: item.id, amount: parsed.value, unit: field.unit });
        break;
      }
      case "scale":
        if (field.value !== null) entries.push({ itemId: item.id, value: field.value });
        break;
      case "note": {
        const text = field.text.trim();
        if (text.length > JOURNAL_LIMITS.noteMax) errors[item.id] = NOTE_MAX_MESSAGE;
        else if (text !== "") entries.push({ itemId: item.id, text });
        break;
      }
    }
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, request: { entries } };
}

/** Lỗi 400 `entries.N.*` gắn về mục theo vị trí trong request; lỗi khác giữ để hiện chung. */
export function mapEntryApiErrors(
  details: readonly Pick<ErrorDetail, "path" | "message">[],
  request: PutJournalDayRequest,
): { fields: JournalFormErrors; unmapped: string[] } {
  const fields: JournalFormErrors = {};
  const unmapped: string[] = [];
  for (const detail of details) {
    const match = /^entries\.(\d+)/.exec(detail.path);
    const itemId = match ? request.entries[Number(match[1])]?.itemId : undefined;
    if (itemId && !fields[itemId]) fields[itemId] = detail.message;
    else if (!itemId) unmapped.push(detail.message);
  }
  return { fields, unmapped };
}

/** Đơn vị hiển thị: `viên`, `tách`. */
export function unitLabel(unit: JournalUnit | null): string {
  return unit ? JOURNAL_UNIT_LABELS[unit] : "";
}

/** `1.000 mg`, `2,5 g`, `1 tách`. */
export function formatAmount(amount: number, unit: JournalUnit | null): string {
  const label = unitLabel(unit);
  return label ? `${formatLabValue(amount)} ${label}` : formatLabValue(amount);
}

function describeEntry(item: JournalItem, entry: JournalEntry): string {
  if ((item.kind === "dose" || item.kind === "quantity") && entry.amount !== null) {
    return `${item.name} ${formatAmount(entry.amount, entry.unit ?? item.unit)}`;
  }
  if (item.kind === "scale" && entry.value !== null) return `${item.name} ${entry.value}/${JOURNAL_LIMITS.scaleMax}`;
  return item.name;
}

const SUMMARY_NAMED = 3;

/**
 * Tóm tắt một ngày cho lịch sử và thẻ điền bù: Ốm / mệt đứng đầu, rồi theo thứ tự danh mục. Bốn mục trở xuống kể
 * hết; nhiều hơn thì ba mục đầu rồi "và N mục khác". Ghi chú chỉ hiện tên mục.
 */
export function summarizeEntries(items: readonly JournalItem[], entries: readonly JournalEntry[]): string {
  if (entries.length === 0) return "Không có mục nào";
  const byItem = new Map(entries.map((e) => [e.itemId, e]));
  const ordered = orderedJournalItems(items.filter((i) => byItem.has(i.id)));
  ordered.sort((a, b) => Number(b.key === SICK_ITEM_KEY) - Number(a.key === SICK_ITEM_KEY));
  const named = ordered.map((item) => describeEntry(item, byItem.get(item.id) as JournalEntry));
  if (entries.length <= SUMMARY_NAMED + 1 && named.length === entries.length) return named.join(", ");
  const shown = named.slice(0, SUMMARY_NAMED);
  const rest = entries.length - shown.length;
  return rest > 0 ? `${shown.join(", ")} và ${rest} mục khác` : shown.join(", ");
}

export type JournalPromptKind = "evening" | "backfill";

const PROMPT_STORAGE_PREFIX = "kinetiq:journal-prompt:";
/** Giữ dấu "đã đóng" 7 ngày; lời nhắc chỉ hỏi ngày hiện tại hoặc hôm qua nên khoá cũ hơn không còn ai đọc. */
const PROMPT_STORAGE_KEEP_DAYS = 7;
const PROMPT_KEY_PATTERN = /^kinetiq:journal-prompt:([^:]+):(evening|backfill):([^:]+)$/;

/**
 * Khoá `localStorage` đánh dấu lời nhắc đã đóng trên máy này: `kinetiq:journal-prompt:<userId>:<kind>:<date>`.
 * Gắn id người dùng để trên máy dùng chung, người này đóng lời nhắc không làm người kia mất lời nhắc.
 */
export function promptStorageKey(userId: string, kind: JournalPromptKind, date: string): string {
  return `${PROMPT_STORAGE_PREFIX}${userId}:${kind}:${date}`;
}

/**
 * Các khoá lời nhắc cần xoá: ngày cũ hơn 7 ngày so với `journalDate`, ngày hỏng, hoặc khoá kiểu cũ chưa có id người
 * dùng. Khoá không bắt đầu bằng `kinetiq:journal-prompt:` thì không đụng tới.
 */
export function staleJournalPromptKeys(keys: Iterable<string>, journalDate: string): string[] {
  const cutoff = addDaysToDate(journalDate, -PROMPT_STORAGE_KEEP_DAYS);
  const stale: string[] = [];
  for (const key of keys) {
    if (!key.startsWith(PROMPT_STORAGE_PREFIX)) continue;
    const date = PROMPT_KEY_PATTERN.exec(key)?.[3];
    if (!date || !parseDateKey(date) || date < cutoff) stale.push(key);
  }
  return stale;
}

/**
 * Chủ của tấm nhắc: id người dùng khi phiên đang đăng nhập, còn lại `null`. Host dựng lại toàn bộ state theo giá trị
 * này, nên đổi người dùng hay mất phiên không bao giờ để lộ danh mục, ngày của phiên trước.
 */
export function journalPromptOwner(session: { status: string; user?: { id: string } }): string | null {
  return session.status === "authenticated" && session.user ? session.user.id : null;
}

/** Nút giữa của điền bù: "Dùng lại như ngày 05/12 (6 mục)", số mục là số entry sẽ được chép sang form. */
export function reuseLabel(suggestion: Pick<JournalDay, "date" | "entries">): string {
  return `Dùng lại như ngày ${shortDate(suggestion.date)} (${suggestion.entries.length} mục)`;
}

/** Thông báo sau khi lưu: "Đã lưu nhật ký 14/12/2026". */
export function savedMessage(date: string): string {
  return `Đã lưu nhật ký ${fullDate(date)}`;
}

/** Số ngày lịch sử hiện ở `/nhat-ky`. */
export const HISTORY_DAYS = 14;

/** Khoảng lịch sử 14 ngày kết thúc ở ngày nhật ký hiện tại. */
export function historyRange(journalDate: string): { from: string; to: string } {
  return { from: addDaysToDate(journalDate, -(HISTORY_DAYS - 1)), to: journalDate };
}

export const NETWORK_MESSAGE = "Không kết nối được máy chủ Kinetiq. Hãy kiểm tra mạng rồi thử lại.";
export const SAVE_FAILED_MESSAGE = "Chưa lưu được nhật ký. Lựa chọn của bạn vẫn còn trên form, hãy thử lại.";

/**
 * Câu lỗi khi lưu hoặc bỏ qua: mất mạng, 503 (câu của máy chủ), còn lại câu chung. `fallback` cho phép từng màn
 * dùng câu riêng (danh mục: "Chưa lưu được thay đổi…").
 */
export function describeJournalFailure(error: unknown, fallback: string = SAVE_FAILED_MESSAGE): string {
  if (!isApiClientError(error)) return fallback;
  if (error.kind === "network") return NETWORK_MESSAGE;
  if (error.status === 503 && error.serverMessage) return error.serverMessage;
  if (error.status === 409 && error.serverMessage) return error.serverMessage;
  return fallback;
}

/**
 * Host chỉ mở tấm khi không ở `/nhat-ky` (trang đã có form và thẻ điền bù), danh mục có ít nhất một mục bật và ngày
 * vẫn trống (máy chủ đã quyết định có lời nhắc; kiểm lại để không mở tấm cho ngày vừa được ghi ở máy khác).
 */
export function shouldOpenJournalPrompt({
  pathname,
  items,
  day,
}: {
  pathname: string;
  items: readonly JournalItem[];
  day: { status: string };
}): boolean {
  if (pathname === "/nhat-ky" || pathname.startsWith("/nhat-ky/")) return false;
  if (!items.some((i) => i.enabled && !i.archived)) return false;
  return day.status === "empty";
}

/** Đường dẫn form một ngày: `/nhat-ky?ngay=2026-12-13`, thêm `&dung-lai=1` khi dùng lại; giữ `kich-ban` ở chế độ mock. */
export function journalDayHref(
  date: string,
  { reuse = false, scenario }: { reuse?: boolean; scenario?: string } = {},
): string {
  const params = new URLSearchParams({ ngay: date });
  if (reuse) params.set("dung-lai", "1");
  if (scenario) params.set("kich-ban", scenario);
  return `/nhat-ky?${params.toString()}`;
}
