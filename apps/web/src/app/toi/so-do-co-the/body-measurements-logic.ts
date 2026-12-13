import {
  BODY_MEASUREMENT_FIELDS,
  BODY_MEASUREMENT_RANGES,
  type BodyMeasurementField,
  type ManualBodyMeasurement,
  type UpsertBodyMeasurementRequest,
} from "@kinetiq/contracts";
import { formatLabValue, parseDecimalInput } from "@/lib/format";

// Logic thuần của trang `/toi/so-do-co-the`: ô nhập của một lần khám, kiểm ở client với cùng khoảng như API,
// thân gửi đi, dòng tóm tắt trong danh sách và ánh xạ lỗi 400 vào ô.

export interface BodyFieldSpec {
  key: BodyMeasurementField;
  label: string;
  /** Đơn vị ở cuối ô; chuỗi rỗng là không có đơn vị (thang mỡ nội tạng). */
  unit: string;
  /** `id` của ô để khối lỗi nhảy tới. */
  id: string;
  /** Ô hiện sẵn; các ô còn lại nằm sau **Thêm chỉ số**. */
  primary: boolean;
}

export const BODY_FORM_FIELDS: readonly BodyFieldSpec[] = [
  { key: "weightKg", label: "Cân nặng", unit: "kg", id: "can-nang", primary: true },
  { key: "bodyFatPct", label: "Tỷ lệ mỡ", unit: "%", id: "ty-le-mo", primary: true },
  { key: "muscleMassKg", label: "Khối lượng cơ", unit: "kg", id: "khoi-luong-co", primary: true },
  { key: "boneMassKg", label: "Khối lượng xương", unit: "kg", id: "khoi-luong-xuong", primary: false },
  { key: "bodyWaterPct", label: "Tỷ lệ nước", unit: "%", id: "ty-le-nuoc", primary: false },
  { key: "visceralFat", label: "Mỡ nội tạng", unit: "", id: "mo-noi-tang", primary: false },
  { key: "metabolicAge", label: "Tuổi trao đổi chất", unit: "tuổi", id: "tuoi-trao-doi-chat", primary: false },
];

export const MEASURE_DATE_ID = "ngay-do";

export type BodyFormKey = BodyMeasurementField | "measureDate";
export type BodyFormErrors = Partial<Record<BodyFormKey, string>>;

export interface BodyFormState {
  measureDate: string;
  values: Record<BodyMeasurementField, string>;
}

function blankValues(): Record<BodyMeasurementField, string> {
  return Object.fromEntries(BODY_MEASUREMENT_FIELDS.map((field) => [field, ""])) as Record<BodyMeasurementField, string>;
}

/** Biểu mẫu trống cho lần khám mới, ngày đo mặc định là hôm nay. */
export function emptyBodyForm(today: string): BodyFormState {
  return { measureDate: today, values: blankValues() };
}

/** Lần khám đã lưu về ô nhập, số thập phân dùng dấu phẩy: 68.4 → `68,4`. */
export function measurementToForm(measurement: ManualBodyMeasurement): BodyFormState {
  const values = blankValues();
  for (const field of BODY_MEASUREMENT_FIELDS) {
    const value = measurement[field];
    values[field] = value === null ? "" : String(value).replace(".", ",");
  }
  return { measureDate: measurement.measureDate, values };
}

function formatBound(value: number): string {
  return String(value).replace(".", ",");
}

/** Cùng câu với API để lỗi ở client và lỗi trả về giống nhau. */
export function bodyRangeMessage(spec: BodyFieldSpec): string {
  const { min, max, integer } = BODY_MEASUREMENT_RANGES[spec.key];
  const unit = spec.unit === "" ? "" : spec.unit === "%" ? "%" : ` ${spec.unit}`;
  return `${spec.label} phải ${integer ? "là số nguyên " : ""}từ ${formatBound(min)} đến ${formatBound(max)}${unit}.`;
}

export const BODY_EMPTY_MESSAGE = "Cần nhập ít nhất một chỉ số của lần khám.";
export const BODY_DATE_MESSAGE = "Chọn ngày đo, không sau hôm nay.";
export const BODY_DATE_TAKEN_MESSAGE = "Ngày này đã có lần khám. Chọn lần khám đó trong danh sách để sửa.";

/** Kiểm ở client: ngày đo có và không sau hôm nay, mỗi ô là số trong khoảng, có ít nhất một ô. */
export function validateBodyForm(state: BodyFormState, today: string): BodyFormErrors {
  const errors: BodyFormErrors = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(state.measureDate) || state.measureDate > today) {
    errors.measureDate = BODY_DATE_MESSAGE;
  }
  let filled = 0;
  for (const spec of BODY_FORM_FIELDS) {
    const value = parseDecimalInput(state.values[spec.key]);
    if (value === null) continue;
    filled += 1;
    const { min, max, integer } = BODY_MEASUREMENT_RANGES[spec.key];
    if (Number.isNaN(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      errors[spec.key] = bodyRangeMessage(spec);
    }
  }
  if (filled === 0) errors.weightKg ??= BODY_EMPTY_MESSAGE;
  return errors;
}

/** Thân `PUT`: gửi đủ bảy trường (ô trống là `null`) vì API thay cả lần khám. Chỉ gọi khi không có lỗi. */
export function buildBodyRequest(state: BodyFormState): UpsertBodyMeasurementRequest {
  const request: UpsertBodyMeasurementRequest = {};
  for (const field of BODY_MEASUREMENT_FIELDS) request[field] = parseDecimalInput(state.values[field]);
  return request;
}

/** Cân nặng đổi so với lần khám cùng ngày đã lưu (hoặc lần khám mới có cân) thì API tính lại điểm 28 ngày. */
export function weightChanges(previous: ManualBodyMeasurement | undefined, request: UpsertBodyMeasurementRequest): boolean {
  return (previous?.weightKg ?? null) !== (request.weightKg ?? null);
}

/** Dòng tóm tắt một lần khám: `68,4 kg · Mỡ 22,5% · Cơ 49,8 kg · +2 chỉ số`. */
export function summarizeMeasurement(measurement: ManualBodyMeasurement): string {
  const parts: string[] = [];
  if (measurement.weightKg !== null) parts.push(`${formatLabValue(measurement.weightKg)} kg`);
  if (measurement.bodyFatPct !== null) parts.push(`Mỡ ${formatLabValue(measurement.bodyFatPct)}%`);
  if (measurement.muscleMassKg !== null) parts.push(`Cơ ${formatLabValue(measurement.muscleMassKg)} kg`);
  const extra = BODY_FORM_FIELDS.filter((spec) => !spec.primary && measurement[spec.key] !== null).length;
  if (extra > 0) parts.push(`+${extra} chỉ số`);
  return parts.join(" · ");
}

/** Có ô phụ nào đang có số: mở sẵn phần **Thêm chỉ số** khi sửa. */
export function hasSecondaryValues(state: BodyFormState): boolean {
  return BODY_FORM_FIELDS.some((spec) => !spec.primary && state.values[spec.key].trim() !== "");
}

/** Ánh xạ `details[]` của lỗi 400 vào ô theo `path`; câu không gắn được vào ô nào thì để riêng. */
export function mapBodyApiErrors(details: ReadonlyArray<{ path: string; message: string }>): {
  fields: BodyFormErrors;
  unmapped: string[];
} {
  const fields: BodyFormErrors = {};
  const unmapped: string[] = [];
  const keys: readonly string[] = [...BODY_MEASUREMENT_FIELDS, "measureDate"];
  for (const { path, message } of details) {
    const key = path === "date" ? "measureDate" : path;
    if (keys.includes(key)) fields[key as BodyFormKey] ??= message;
    else unmapped.push(message);
  }
  return { fields, unmapped };
}

/** Dải sau khi lưu hoặc xoá; có đổi cân nặng thì báo đang tính lại điểm. */
export function bodyNoticeMessage(kind: "saved" | "deleted", dateLabel: string, recalculating: boolean): string {
  const head = kind === "saved" ? `Đã lưu lần khám ngày ${dateLabel}.` : `Đã xoá lần khám ngày ${dateLabel}.`;
  return recalculating ? `${head} Kinetiq đang tính lại điểm 28 ngày gần nhất, có thể mất vài phút.` : head;
}
