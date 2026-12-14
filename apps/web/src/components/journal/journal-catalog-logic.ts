import {
  JOURNAL_LIMITS,
  isJournalAmountKind,
  type CreateJournalItemRequest,
  type JournalCategory,
  type JournalItem,
  type JournalItemKind,
  type JournalUnit,
  type UpdateJournalItemRequest,
} from "@kinetiq/contracts";
import {
  JOURNAL_CATEGORY_LABELS,
  amountToInput,
  formatAmount,
  groupJournalItems,
  parseAmount,
  unitLabel,
} from "./journal-logic";

// Logic thuần của `/toi/nhat-ky`: dòng danh mục, sắp xếp trong nhóm, tấm sửa và thêm mục, giờ nhắc.

/** Cách ghi viết hoa đầu, dùng làm nhãn lựa chọn và dòng phụ của danh mục. */
export const KIND_OPTION_LABELS: Record<JournalItemKind, string> = {
  check: "Có / không",
  dose: "Có, kèm liều",
  quantity: "Số lượng",
  scale: "Thang 1–5",
  note: "Ghi chú chữ",
};

/** Dòng 2 của dòng danh mục: `15 mg`, `Số lượng · kcal`, `Có / không`; mục riêng thêm `Mục của bạn · `. */
export function catalogItemDetail(item: JournalItem): string {
  let detail: string;
  if (item.kind === "dose") {
    detail =
      item.defaultAmount !== null
        ? formatAmount(item.defaultAmount, item.unit)
        : `Có, kèm liều · ${unitLabel(item.unit)}`;
  } else if (item.kind === "quantity") {
    detail = `Số lượng · ${unitLabel(item.unit)}`;
  } else {
    detail = KIND_OPTION_LABELS[item.kind];
  }
  return item.key === null ? `Mục của bạn · ${detail}` : detail;
}

const SCALE_LEGENDS: Record<string, readonly [string, string]> = {
  energy: ["Rất mệt", "Rất khoẻ"],
  mood: ["Rất tệ", "Rất tốt"],
  soreness: ["Không đau", "Đau nhiều"],
};

/** Chú thích hai đầu thang 1–5. */
export function scaleLegend(key: string | null): readonly [string, string] {
  return (key ? SCALE_LEGENDS[key] : undefined) ?? ["Thấp nhất", "Cao nhất"];
}

export interface MoveResult {
  /** Danh sách mục với `sortOrder` mới. */
  items: JournalItem[];
  /** Mọi id theo thứ tự mới, gửi `PUT /me/journal/items/order`. */
  ids: string[];
  /** Vị trí mới (bắt đầu từ 1) trong nhóm. */
  position: number;
}

/** Đổi chỗ với mục liền trên hoặc liền dưới trong cùng nhóm; ở đầu hoặc cuối nhóm thì `null`. */
export function moveItem(items: readonly JournalItem[], id: string, direction: "up" | "down"): MoveResult | null {
  const groups = groupJournalItems(items);
  const group = groups.find((g) => g.items.some((i) => i.id === id));
  if (!group) return null;
  const index = group.items.findIndex((i) => i.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= group.items.length) return null;
  const reordered = [...group.items];
  const [moved] = reordered.splice(index, 1);
  if (!moved) return null;
  reordered.splice(target, 0, moved);
  const flat = groups.flatMap((g) => (g.category === group.category ? reordered : g.items));
  const next = flat.map((item, order) => ({ ...item, sortOrder: order + 1 }));
  return { items: next, ids: next.map((i) => i.id), position: target + 1 };
}

/** Câu đọc sau khi sắp xếp. */
export function moveAnnouncement(item: JournalItem, direction: "up" | "down", position: number): string {
  return `Đã đưa ${item.name} ${direction === "up" ? "lên" : "xuống"} vị trí ${position} trong ${JOURNAL_CATEGORY_LABELS[item.category]}.`;
}

/** Khi chưa tự chọn cách ghi, đổi nhóm thì cách ghi theo nhóm. */
export function defaultKindFor(category: JournalCategory): JournalItemKind {
  if (category === "supplement") return "dose";
  if (category === "activity") return "check";
  return "scale";
}

export interface JournalItemForm {
  name: string;
  category: JournalCategory;
  kind: JournalItemKind;
  amountText: string;
  unit: JournalUnit;
  isPrivate: boolean;
}

export type JournalItemFormErrors = Partial<Record<"name" | "amount" | "unit", string>>;

export const NAME_REQUIRED_MESSAGE = "Nhập tên mục.";
export const ITEMS_FULL_MESSAGE = "Đã đủ 60 mục. Lưu trữ mục không dùng để thêm mục mới.";

/** Mặc định của tấm Thêm mục: Thực phẩm chức năng, có kèm liều, đơn vị mg. */
export function emptyItemForm(): JournalItemForm {
  return { name: "", category: "supplement", kind: "dose", amountText: "", unit: "mg", isPrivate: false };
}

export function itemToForm(item: JournalItem): JournalItemForm {
  return {
    name: item.name,
    category: item.category,
    kind: item.kind,
    amountText: item.defaultAmount !== null ? amountToInput(item.defaultAmount) : "",
    unit: item.unit ?? (item.kind === "quantity" ? "ml" : "mg"),
    isPrivate: item.isPrivate,
  };
}

/** Kiểm trước khi gửi: tên mục riêng không trống, liều > 0 và ≤ 100.000. */
export function validateItemForm(form: JournalItemForm, { custom }: { custom: boolean }): JournalItemFormErrors {
  const errors: JournalItemFormErrors = {};
  if (custom && form.name.trim() === "") errors.name = NAME_REQUIRED_MESSAGE;
  if (custom && form.name.trim().length > JOURNAL_LIMITS.nameMax) errors.name = "Tên mục tối đa 40 ký tự.";
  if (form.kind === "dose") {
    const parsed = parseAmount(form.amountText, "dose");
    if ("error" in parsed) errors.amount = parsed.error;
  }
  return errors;
}

function parsedAmount(form: JournalItemForm): number | null {
  const parsed = parseAmount(form.amountText, "dose");
  return "value" in parsed ? parsed.value : null;
}

/** Chỉ gửi trường đã đổi; không đổi gì thì `null`. Tên chỉ đổi được với mục riêng; nhóm, kiểu không đổi ở tấm này. */
export function buildUpdateRequest(item: JournalItem, form: JournalItemForm): UpdateJournalItemRequest | null {
  const request: UpdateJournalItemRequest = {};
  const name = form.name.trim();
  if (item.key === null && name !== item.name) request.name = name;
  if (item.kind === "dose") {
    const amount = parsedAmount(form);
    if (amount !== item.defaultAmount) request.defaultAmount = amount;
  }
  if (isJournalAmountKind(item.kind) && form.unit !== item.unit) request.unit = form.unit;
  if (form.isPrivate !== item.isPrivate) request.isPrivate = form.isPrivate;
  return Object.keys(request).length > 0 ? request : null;
}

/** Thân `POST /me/journal/items`: mục mới đang bật. */
export function buildCreateRequest(form: JournalItemForm): CreateJournalItemRequest {
  const base = { name: form.name.trim(), category: form.category, kind: form.kind };
  if (form.kind === "dose") {
    const amount = parsedAmount(form);
    return {
      ...base,
      ...(amount !== null ? { defaultAmount: amount } : {}),
      unit: form.unit,
      enabled: true,
      isPrivate: form.isPrivate,
    };
  }
  if (form.kind === "quantity") return { ...base, unit: form.unit, enabled: true, isPrivate: form.isPrivate };
  return { ...base, enabled: true, isPrivate: form.isPrivate };
}

/** Lỗi 400 của API theo trường (`name`, `defaultAmount`, `unit`); còn lại hiện chung. */
export function mapItemApiErrors(details: readonly { path: string; message: string }[]): {
  fields: JournalItemFormErrors;
  unmapped: string[];
} {
  const fields: JournalItemFormErrors = {};
  const unmapped: string[] = [];
  for (const { path, message } of details) {
    if (path === "name") fields.name = message;
    else if (path === "defaultAmount") fields.amount = message;
    else if (path === "unit") fields.unit = message;
    else unmapped.push(message);
  }
  return { fields, unmapped };
}

const REMINDER_START_MINUTES = 18 * 60;
const REMINDER_END_MINUTES = 23 * 60 + 30;
const REMINDER_STEP_MINUTES = 15;
const pad2 = (value: number) => String(value).padStart(2, "0");

/** Giờ nhắc chọn được: 18:00 tới 23:30, bước 15 phút. */
export const REMINDER_TIME_OPTIONS: readonly string[] = Array.from(
  { length: (REMINDER_END_MINUTES - REMINDER_START_MINUTES) / REMINDER_STEP_MINUTES + 1 },
  (_, index) => {
    const minutes = REMINDER_START_MINUTES + index * REMINDER_STEP_MINUTES;
    return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
  },
);

/** Danh sách giờ cho ô chọn; giờ đang lưu nằm ngoài danh sách vẫn được hiện để không đổi ngầm. */
export function reminderTimeOptions(current: string): string[] {
  if (REMINDER_TIME_OPTIONS.includes(current)) return [...REMINDER_TIME_OPTIONS];
  return [...REMINDER_TIME_OPTIONS, current].sort();
}

/** Số mục đang bật trên tổng số mục của một nhóm: `3/7 đang bật`. */
export function enabledCountLabel(items: readonly JournalItem[]): string {
  return `${items.filter((i) => i.enabled).length}/${items.length} đang bật`;
}
