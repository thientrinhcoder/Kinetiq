import {
  acceptedLabUnits,
  LAB_RESULTS_PER_REQUEST_MAX,
  type CreateLabResultItem,
  type CreateLabResultsRequest,
  type ErrorDetail,
  type LabAnalyte,
  type LabResult,
  type LabResultSource,
  type UpdateLabResultRequest,
} from "@kinetiq/contracts";
import { parseDecimalInput } from "@/lib/format";
import { formatLocalDate } from "./lab-results-logic";

/** Số chữ số tối đa khi đưa một số về ô nhập: đủ cho khoảng tham chiếu 3 chữ số thập phân của phiếu. */
const INPUT_DECIMALS = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 6, useGrouping: false });

/** Số đưa vào ô nhập với dấu phẩy thập phân, không nhóm nghìn: `5.8` → `5,8`, `1234` → `1234`. */
export function formatInputNumber(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? INPUT_DECIMALS.format(value) : "";
}

export const OTHER_UNIT_MAX_LENGTH = 20;
export const NAME_MAX_LENGTH = 120;

/** Một dòng chỉ số trong biểu mẫu; mọi ô số giữ nguyên chữ người dùng gõ. */
export interface LabRowState {
  /** Số thứ tự tạo dòng, ổn định khi bỏ dòng khác; dùng làm `key` và `id` ô. */
  key: number;
  analyte: LabAnalyte | "";
  /** Tên chỉ số; chỉ có nghĩa với `other`. */
  name: string;
  value: string;
  /** Chỉ số danh mục: một đơn vị trong danh mục, rỗng khi chưa chọn. `other`: đơn vị tự do. */
  unit: string;
  refLow: string;
  refHigh: string;
  /** Khoảng tham chiếu nguyên văn trên phiếu (chỉ đọc, đi theo dòng khi lưu). */
  refText: string | null;
  /** Dòng nguyên văn trên phiếu để đối chiếu; chỉ có khi dòng đến từ ảnh. */
  rawText: string | null;
  /** Claude đọc không chắc: tô vàng, hiện huy hiệu "Cần soát". */
  needsReview: boolean;
}

export interface LabVisitState {
  /** `YYYY-MM-DD` từ ô ngày, rỗng khi chưa chọn. */
  measuredOn: string;
  labName: string;
}

/** Một dòng điền sẵn; `ExtractedLabItem` của kết quả đọc phiếu khớp kiểu này. */
export interface LabFormInitialItem {
  analyte: LabAnalyte;
  name: string | null;
  value: number | null;
  unit: string | null;
  refLow: number | null;
  refHigh: number | null;
  refText: string | null;
  /** Dòng nguyên văn trên phiếu. */
  rawText?: string | null;
  /** `low` tô vàng dòng đó. */
  confidence?: "high" | "low";
}

/** Giá trị điền sẵn cho biểu mẫu; `ExtractLabResultsResponse` khớp kiểu này (thừa `remainingToday` được bỏ qua). */
export interface LabFormInitialValues {
  /** `null` khi phiếu không đọc được ngày: ô ngày để trống và khối Lần khám tô vàng. */
  measuredOn: string | null;
  labName: string | null;
  items: readonly LabFormInitialItem[];
}

/** Nhãn các đơn vị đầu tiên của chỉ số danh mục, hoặc `[]` với `other` và dòng chưa chọn chỉ số. */
export function unitsOf(analyte: LabAnalyte | ""): readonly string[] {
  if (analyte === "") return [];
  return acceptedLabUnits(analyte) ?? [];
}

export function emptyRow(key: number): LabRowState {
  return {
    key,
    analyte: "",
    name: "",
    value: "",
    unit: "",
    refLow: "",
    refHigh: "",
    refText: null,
    rawText: null,
    needsReview: false,
  };
}

/** Đổi chỉ số: đơn vị về đơn vị đầu của chỉ số mới (`other` thì để trống), giữ giá trị và khoảng. */
export function changeAnalyte(row: LabRowState, analyte: LabAnalyte | ""): LabRowState {
  const [firstUnit = ""] = unitsOf(analyte);
  return { ...row, analyte, unit: firstUnit };
}

/** Dòng từ một dòng đã lưu, để sửa. */
export function rowFromResult(result: LabResult, key = 1): LabRowState {
  return {
    key,
    analyte: result.analyte,
    name: result.name ?? "",
    value: formatInputNumber(result.value),
    unit: result.unit,
    refLow: formatInputNumber(result.refLow),
    refHigh: formatInputNumber(result.refHigh),
    refText: result.refText,
    rawText: null,
    needsReview: false,
  };
}

/**
 * Dòng từ một dòng điền sẵn (kết quả đọc phiếu). Cần soát khi Claude không chắc, chưa có giá trị, hoặc
 * chỉ số có nhiều đơn vị mà phiếu không cho biết đơn vị nào.
 */
export function rowFromInitial(item: LabFormInitialItem, key: number): LabRowState {
  const units = unitsOf(item.analyte);
  let unit: string;
  if (item.analyte === "other") unit = item.unit ?? "";
  else if (units.length === 1) unit = units[0] ?? "";
  else unit = item.unit !== null && units.includes(item.unit) ? item.unit : "";
  const unitMissing = item.analyte !== "other" && unit === "";
  return {
    key,
    analyte: item.analyte,
    name: item.name ?? "",
    value: formatInputNumber(item.value),
    unit,
    refLow: formatInputNumber(item.refLow),
    refHigh: formatInputNumber(item.refHigh),
    refText: item.refText,
    rawText: item.rawText ?? null,
    needsReview: item.confidence === "low" || item.value === null || unitMissing,
  };
}

/** Trạng thái đầu của biểu mẫu: giá trị điền sẵn, hoặc một dòng trống khi nhập tay. */
export function initialFormState(initial: LabFormInitialValues | undefined): {
  visit: LabVisitState;
  rows: LabRowState[];
} {
  if (!initial) return { visit: { measuredOn: "", labName: "" }, rows: [emptyRow(1)] };
  const rows = initial.items.slice(0, LAB_RESULTS_PER_REQUEST_MAX).map((item, index) => rowFromInitial(item, index + 1));
  return {
    visit: { measuredOn: initial.measuredOn ?? "", labName: initial.labName ?? "" },
    rows: rows.length > 0 ? rows : [emptyRow(1)],
  };
}

export type RowField = "analyte" | "name" | "value" | "unit" | "refLow" | "refHigh";
export type VisitField = "measuredOn" | "labName";

export const ROW_FIELDS = ["analyte", "name", "value", "unit", "refLow", "refHigh"] as const satisfies readonly RowField[];
export const VISIT_FIELDS = ["measuredOn", "labName"] as const satisfies readonly VisitField[];

export type RowErrors = Partial<Record<RowField, string>>;
export type VisitErrors = Partial<Record<VisitField, string>>;

export interface LabFormErrors {
  visit: VisitErrors;
  /** Theo `key` của dòng. */
  rows: Record<number, RowErrors>;
  /** Lỗi của API không gắn được vào ô nào. */
  unmapped: string[];
}

export const NO_ERRORS: LabFormErrors = { visit: {}, rows: {}, unmapped: [] };

const VISIT_FIELD_LABELS: Record<VisitField, string> = { measuredOn: "Ngày đo", labName: "Nơi khám" };
const ROW_FIELD_LABELS: Record<RowField, string> = {
  analyte: "Chỉ số",
  name: "Tên chỉ số",
  value: "Giá trị",
  unit: "Đơn vị",
  refLow: "Tham chiếu từ",
  refHigh: "Tham chiếu đến",
};

export function visitFieldId(field: VisitField): string {
  return field === "measuredOn" ? "lab-ngay-do" : "lab-noi-kham";
}

export function rowFieldId(key: number, field: RowField): string {
  return `lab-dong-${key}-${field}`;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRealDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  return date.getUTCFullYear() === year && date.getUTCMonth() === (month ?? 1) - 1 && date.getUTCDate() === day;
}

/** Kiểm lần khám. `today` là ngày hôm nay giờ Việt Nam, `YYYY-MM-DD`. */
export function validateVisit(visit: LabVisitState, today: string): VisitErrors {
  const errors: VisitErrors = {};
  if (visit.measuredOn === "" || !isRealDate(visit.measuredOn)) errors.measuredOn = "Chọn ngày làm xét nghiệm.";
  else if (visit.measuredOn > today) {
    errors.measuredOn = `Ngày đo không được sau hôm nay (${formatLocalDate(today)}).`;
  }
  if (visit.labName.trim().length > NAME_MAX_LENGTH) {
    errors.labName = `Nơi khám tối đa ${NAME_MAX_LENGTH} ký tự.`;
  }
  return errors;
}

/** Kiểm một dòng; câu lỗi theo đặc tả và hợp đồng. */
export function validateRow(row: LabRowState): RowErrors {
  const errors: RowErrors = {};
  if (row.analyte === "") errors.analyte = "Chọn chỉ số cho dòng này.";
  if (row.analyte === "other") {
    if (row.name.trim() === "") errors.name = "Cần nhập tên chỉ số";
    else if (row.name.trim().length > NAME_MAX_LENGTH) errors.name = `Tên chỉ số tối đa ${NAME_MAX_LENGTH} ký tự.`;
  }

  const value = parseDecimalInput(row.value);
  if (value === null) errors.value = "Nhập giá trị in trên phiếu.";
  else if (!Number.isFinite(value)) errors.value = "Giá trị phải là số, ví dụ 5,8.";

  const units = unitsOf(row.analyte);
  if (row.analyte !== "" && row.analyte !== "other" && !units.includes(row.unit)) {
    errors.unit = "Chọn đơn vị in trên phiếu.";
  } else if (row.analyte === "other" && row.unit.trim().length > OTHER_UNIT_MAX_LENGTH) {
    errors.unit = `Đơn vị tối đa ${OTHER_UNIT_MAX_LENGTH} ký tự.`;
  }

  const low = parseDecimalInput(row.refLow);
  const high = parseDecimalInput(row.refHigh);
  const rangeMessage = "Khoảng tham chiếu phải là số, ví dụ 3,9.";
  if (low !== null && !Number.isFinite(low)) errors.refLow = rangeMessage;
  if (high !== null && !Number.isFinite(high)) errors.refHigh = rangeMessage;
  if (low !== null && high !== null && Number.isFinite(low) && Number.isFinite(high) && low > high) {
    errors.refHigh = "Cận trên phải lớn hơn hoặc bằng cận dưới";
  }
  return errors;
}

export function hasErrors(errors: LabFormErrors): boolean {
  return (
    Object.keys(errors.visit).length > 0 ||
    Object.values(errors.rows).some((row) => Object.keys(row).length > 0) ||
    errors.unmapped.length > 0
  );
}

/** Kiểm cả biểu mẫu; chỉ giữ dòng có lỗi trong `rows`. */
export function validateForm(visit: LabVisitState, rows: readonly LabRowState[], today: string): LabFormErrors {
  const rowErrors: Record<number, RowErrors> = {};
  for (const row of rows) {
    const errors = validateRow(row);
    if (Object.keys(errors).length > 0) rowErrors[row.key] = errors;
  }
  return { visit: validateVisit(visit, today), rows: rowErrors, unmapped: [] };
}

export interface ErrorSummaryEntry {
  /** `id` của ô để nhảy tới. */
  id: string;
  /** `Ngày đo`, `Chỉ số 3: Giá trị`. */
  label: string;
  message: string;
}

/** Các lỗi theo thứ tự trên màn: lần khám, rồi từng dòng. */
export function summarizeErrors(errors: LabFormErrors, rows: readonly LabRowState[]): ErrorSummaryEntry[] {
  const entries: ErrorSummaryEntry[] = [];
  for (const field of VISIT_FIELDS) {
    const message = errors.visit[field];
    if (message) entries.push({ id: visitFieldId(field), label: VISIT_FIELD_LABELS[field], message });
  }
  rows.forEach((row, index) => {
    const rowErrors = errors.rows[row.key];
    if (!rowErrors) return;
    for (const field of ROW_FIELDS) {
      const message = rowErrors[field];
      if (message) {
        entries.push({
          id: rowFieldId(row.key, field),
          label: `Chỉ số ${index + 1}: ${ROW_FIELD_LABELS[field]}`,
          message,
        });
      }
    }
  });
  return entries;
}

/** Số ô lỗi, kể cả lỗi của API chưa gắn được vào ô. */
export function countErrors(errors: LabFormErrors, rows: readonly LabRowState[]): number {
  return summarizeErrors(errors, rows).length + errors.unmapped.length;
}

const ITEM_PATH = /^items\.(\d+)\.(\w+)$/;

function isRowField(value: string): value is RowField {
  return (ROW_FIELDS as readonly string[]).includes(value);
}

function isVisitField(value: string): value is VisitField {
  return (VISIT_FIELDS as readonly string[]).includes(value);
}

/**
 * Gắn lỗi 400 của API vào ô theo `path`: `items.2.value` là dòng thứ 3 (đếm từ 0 ở `path`), ô Giá trị;
 * `measuredOn` và `labName` là ô của lần khám; `value`, `unit`… không có tiền tố là ô của dòng duy nhất khi
 * sửa một dòng. Lỗi không gắn được (như `items` hoặc `refText`) vào `unmapped`. Một ô giữ câu lỗi đầu tiên.
 */
export function mapApiFieldErrors(details: readonly ErrorDetail[], rows: readonly LabRowState[]): LabFormErrors {
  const result: LabFormErrors = { visit: {}, rows: {}, unmapped: [] };
  const setRow = (key: number, field: RowField, message: string) => {
    const current = result.rows[key] ?? {};
    result.rows[key] = { ...current, [field]: current[field] ?? message };
  };
  for (const { path, message } of details) {
    const item = ITEM_PATH.exec(path);
    if (item) {
      const row = rows[Number(item[1])];
      const field = item[2] ?? "";
      if (row && isRowField(field)) setRow(row.key, field, message);
      else result.unmapped.push(message);
    } else if (isVisitField(path)) {
      result.visit[path] ??= message;
    } else if (isRowField(path) && rows.length === 1 && rows[0]) {
      setRow(rows[0].key, path, message);
    } else {
      result.unmapped.push(message);
    }
  }
  return result;
}

function parsedOrNull(text: string): number | null {
  const parsed = parseDecimalInput(text);
  return parsed !== null && Number.isFinite(parsed) ? parsed : null;
}

/** Dòng thành phần thân yêu cầu; `null` khi dòng còn thiếu hoặc sai (đã báo lỗi ở bước kiểm). */
export function rowToItem(row: LabRowState): CreateLabResultItem | null {
  if (row.analyte === "") return null;
  const value = parsedOrNull(row.value);
  if (value === null) return null;
  return {
    analyte: row.analyte,
    name: row.analyte === "other" ? row.name.trim() : null,
    value,
    unit: row.unit.trim(),
    refLow: parsedOrNull(row.refLow),
    refHigh: parsedOrNull(row.refHigh),
    refText: row.refText,
  };
}

function nullIfEmpty(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** Thân `POST`; `null` khi có dòng chưa hợp lệ. */
export function buildCreateRequest(
  visit: LabVisitState,
  rows: readonly LabRowState[],
  source: LabResultSource,
): CreateLabResultsRequest | null {
  const items: CreateLabResultItem[] = [];
  for (const row of rows) {
    const item = rowToItem(row);
    if (!item) return null;
    items.push(item);
  }
  return { measuredOn: visit.measuredOn, labName: nullIfEmpty(visit.labName), source, items };
}

/** Chữ trong ô vẫn là số đã lưu (ô chỉ hiện tối đa 6 chữ số thập phân nên so cả chữ lẫn số). */
function sameNumber(text: string, original: number | null): boolean {
  return parsedOrNull(text) === original || text.trim() === formatInputNumber(original);
}

/** Thân `PATCH`: chỉ trường khác với dòng đã lưu. Rỗng nghĩa là không đổi gì. Giả định đã qua `validateRow`. */
export function buildUpdatePatch(original: LabResult, visit: LabVisitState, row: LabRowState): UpdateLabResultRequest {
  const patch: UpdateLabResultRequest = {};
  const item = rowToItem(row);
  if (!item) return patch;

  if (visit.measuredOn !== original.measuredOn) patch.measuredOn = visit.measuredOn;
  const labName = nullIfEmpty(visit.labName);
  if (labName !== original.labName) patch.labName = labName;

  if (item.analyte !== original.analyte) patch.analyte = item.analyte;
  // Tên đổi, hoặc chỉ số đổi từ/ sang `other` làm tên có nghĩa khác đi.
  if (item.name !== original.name) patch.name = item.name;
  if (!sameNumber(row.value, original.value)) patch.value = item.value;
  if (item.unit !== original.unit) patch.unit = item.unit;
  if (!sameNumber(row.refLow, original.refLow)) patch.refLow = item.refLow;
  if (!sameNumber(row.refHigh, original.refHigh)) patch.refHigh = item.refHigh;
  return patch;
}

/** Chữ nút lưu: `Lưu 6 kết quả`, `Lưu 1 kết quả`. */
export function submitLabel(count: number): string {
  return `Lưu ${count} kết quả`;
}
