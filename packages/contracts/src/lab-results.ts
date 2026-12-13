import { z } from "zod";
import { IsoDateTimeSchema, LocalDateSchema } from "./common.js";

// Kết quả xét nghiệm của chính người dùng (`/api/me/lab-results`) và kết quả Claude đọc từ phiếu khám
// (`POST /api/me/lab-results/extract`). Danh mục, quy đổi, giới hạn và câu đồng ý ở
// docs/lab-results-catalog.md. Kết quả xét nghiệm không vào công thức điểm nào và không dùng để chẩn đoán.

export const LabAnalyteSchema = z
  .enum([
    "glucose_fasting",
    "hba1c",
    "cholesterol_total",
    "ldl_c",
    "hdl_c",
    "triglycerides",
    "bp_systolic",
    "bp_diastolic",
    "uric_acid",
    "creatinine",
    "alt",
    "ast",
    "other",
  ])
  .meta({ id: "LabAnalyte" });
export type LabAnalyte = z.infer<typeof LabAnalyteSchema>;

export type CatalogAnalyte = Exclude<LabAnalyte, "other">;

/** Tên hiển thị và đơn vị nhận của từng chỉ số; đơn vị đầu tiên là đơn vị hiển thị mặc định. */
export const LAB_ANALYTES = {
  glucose_fasting: { name: "Glucose lúc đói", units: ["mmol/L", "mg/dL"] },
  hba1c: { name: "HbA1c", units: ["%", "mmol/mol"] },
  cholesterol_total: { name: "Cholesterol toàn phần", units: ["mmol/L", "mg/dL"] },
  ldl_c: { name: "LDL-C", units: ["mmol/L", "mg/dL"] },
  hdl_c: { name: "HDL-C", units: ["mmol/L", "mg/dL"] },
  triglycerides: { name: "Triglycerid", units: ["mmol/L", "mg/dL"] },
  bp_systolic: { name: "Huyết áp tâm thu", units: ["mmHg"] },
  bp_diastolic: { name: "Huyết áp tâm trương", units: ["mmHg"] },
  uric_acid: { name: "Acid uric", units: ["µmol/L", "mg/dL"] },
  creatinine: { name: "Creatinin", units: ["µmol/L", "mg/dL"] },
  alt: { name: "ALT (GPT)", units: ["U/L"] },
  ast: { name: "AST (GOT)", units: ["U/L"] },
} as const satisfies Record<CatalogAnalyte, { name: string; units: readonly [string, ...string[]] }>;

/** Tên hiển thị của mục `other` khi người dùng chưa nhập tên. */
export const OTHER_ANALYTE_LABEL = "Chỉ số khác";

/** Đơn vị nhận của một chỉ số trong danh mục; `other` nhận đơn vị tự do nên trả `null`. */
export function acceptedLabUnits(analyte: LabAnalyte): readonly string[] | null {
  return analyte === "other" ? null : LAB_ANALYTES[analyte].units;
}

/** Hệ số nhân từ đơn vị thứ nhất sang đơn vị thứ hai của các chỉ số quy đổi tuyến tính. */
const LINEAR_FACTORS: Partial<Record<CatalogAnalyte, number>> = {
  glucose_fasting: 18.016, // mmol/L → mg/dL
  cholesterol_total: 38.67,
  ldl_c: 38.67,
  hdl_c: 38.67,
  triglycerides: 88.57,
  uric_acid: 1 / 59.48, // µmol/L → mg/dL (1 mg/dL = 59,48 µmol/L)
  creatinine: 1 / 88.4, // µmol/L → mg/dL (1 mg/dL = 88,4 µmol/L)
};

/**
 * Quy đổi giá trị giữa hai đơn vị nhận của cùng một chỉ số. Cùng đơn vị thì trả nguyên giá trị. Trả `null`
 * khi chỉ số không có quy đổi (`other`, huyết áp, men gan) hoặc đơn vị không thuộc chỉ số. Kết quả không
 * làm tròn; màn hình tự làm tròn khi hiển thị.
 */
export function convertLabValue(analyte: LabAnalyte, value: number, from: string, to: string): number | null {
  const units = acceptedLabUnits(analyte);
  if (!units || !units.includes(from) || !units.includes(to)) return null;
  if (from === to) return value;
  if (analyte === "hba1c") {
    // IFCC (mmol/mol) = (NGSP % − 2,15) × 10,929
    return from === "%" ? (value - 2.15) * 10.929 : value / 10.929 + 2.15;
  }
  const factor = LINEAR_FACTORS[analyte as CatalogAnalyte];
  if (factor === undefined) return null;
  return from === units[0] ? value * factor : value / factor;
}

/**
 * Cờ "ngoài khoảng tham chiếu": `null` khi phiếu không có khoảng tham chiếu dạng số. Không phải chẩn đoán;
 * hệ thống không tự đặt khoảng chuẩn.
 */
export function isOutOfReferenceRange(value: number, refLow: number | null, refHigh: number | null): boolean | null {
  if (refLow === null && refHigh === null) return null;
  return (refLow !== null && value < refLow) || (refHigh !== null && value > refHigh);
}

export const LabResultSourceSchema = z.enum(["manual", "photo"]).meta({ id: "LabResultSource" });
export type LabResultSource = z.infer<typeof LabResultSourceSchema>;

/** Số dòng tối đa của một lần khám gửi lên cùng lúc. */
export const LAB_RESULTS_PER_REQUEST_MAX = 40;

const NameSchema = z.string().trim().min(1).max(120);
const UnitSchema = z.string().trim().max(20);
const RefTextSchema = z.string().trim().min(1).max(100);
const LabNameSchema = z.string().trim().min(1).max(120);

type LineFields = {
  analyte?: LabAnalyte;
  name?: string | null;
  unit?: string | null;
  refLow?: number | null;
  refHigh?: number | null;
};

/**
 * Ràng buộc giữa các trường của một dòng. Thân cập nhật chỉ gửi một phần, nên chỉ kiểm cặp trường có mặt
 * cùng lúc; API kiểm lại trên dòng sau khi gộp.
 */
function checkLine(line: LineFields, ctx: z.RefinementCtx, partial = false): void {
  const nameMissing = line.name === null || (line.name === undefined && !partial);
  if (line.analyte === "other" && nameMissing) {
    ctx.addIssue({ code: "custom", path: ["name"], message: "Cần nhập tên chỉ số" });
  }
  if (line.analyte !== undefined && typeof line.unit === "string") {
    const units = acceptedLabUnits(line.analyte);
    if (units && !units.includes(line.unit)) {
      ctx.addIssue({ code: "custom", path: ["unit"], message: `Đơn vị phải là một trong: ${units.join(", ")}` });
    }
  }
  if (typeof line.refLow === "number" && typeof line.refHigh === "number" && line.refLow > line.refHigh) {
    ctx.addIssue({ code: "custom", path: ["refHigh"], message: "Cận trên phải lớn hơn hoặc bằng cận dưới" });
  }
}

const LabLineFieldsSchema = z.object({
  analyte: LabAnalyteSchema,
  /** Tên chỉ số; bắt buộc với `other`, các chỉ số khác dùng tên trong danh mục. */
  name: NameSchema.nullable(),
  /** Giá trị đúng như trên phiếu hoặc người dùng nhập, không quy đổi. */
  value: z.number().finite(),
  /** Đơn vị nhận của chỉ số; `other` nhận chuỗi tự do, có thể rỗng. */
  unit: UnitSchema,
  refLow: z.number().finite().nullable(),
  refHigh: z.number().finite().nullable(),
  /** Khoảng tham chiếu nguyên văn trên phiếu, ví dụ `< 5,7`. */
  refText: RefTextSchema.nullable(),
});

export const LabResultSchema = LabLineFieldsSchema.extend({
  id: z.uuid(),
  measuredOn: LocalDateSchema,
  labName: LabNameSchema.nullable(),
  source: LabResultSourceSchema,
  /** Chỉ đọc, API tính bằng `isOutOfReferenceRange`. */
  outOfRange: z.boolean().nullable(),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
})
  .superRefine(checkLine)
  .meta({ id: "LabResult" });
export type LabResult = z.infer<typeof LabResultSchema>;

/** `GET /api/me/lab-results` và `201` của `POST`: mới nhất trước (ngày khám giảm dần). */
export const LabResultListResponseSchema = z
  .object({ results: z.array(LabResultSchema) })
  .meta({ id: "LabResultListResponse" });
export type LabResultListResponse = z.infer<typeof LabResultListResponseSchema>;

/** Một dòng trong thân thêm mới; trường tham chiếu và tên có thể bỏ trống. */
export const CreateLabResultItemSchema = LabLineFieldsSchema.extend({
  name: NameSchema.nullable().optional(),
  refLow: z.number().finite().nullable().optional(),
  refHigh: z.number().finite().nullable().optional(),
  refText: RefTextSchema.nullable().optional(),
})
  .superRefine(checkLine)
  .meta({ id: "CreateLabResultItem" });
export type CreateLabResultItem = z.infer<typeof CreateLabResultItemSchema>;

/** `POST /api/me/lab-results`: nhiều dòng của cùng một lần khám, ghi trong một giao dịch. */
export const CreateLabResultsRequestSchema = z
  .object({
    measuredOn: LocalDateSchema,
    labName: LabNameSchema.nullable().optional(),
    source: LabResultSourceSchema,
    items: z.array(CreateLabResultItemSchema).min(1).max(LAB_RESULTS_PER_REQUEST_MAX),
  })
  .meta({ id: "CreateLabResultsRequest" });
export type CreateLabResultsRequest = z.infer<typeof CreateLabResultsRequestSchema>;

/** `PATCH /api/me/lab-results/:id`: gửi trường nào cập nhật trường đó; `source` không đổi được. */
export const UpdateLabResultRequestSchema = LabLineFieldsSchema.extend({
  measuredOn: LocalDateSchema,
  labName: LabNameSchema.nullable(),
})
  .partial()
  .refine((body) => Object.keys(body).length > 0, { message: "Cần ít nhất một trường để cập nhật" })
  .superRefine((body, ctx) => checkLine(body, ctx, true))
  .meta({ id: "UpdateLabResultRequest" });
export type UpdateLabResultRequest = z.infer<typeof UpdateLabResultRequestSchema>;

/** Giới hạn đọc phiếu khám, chủ dự án chốt ngày 12/12/2026. */
export const LAB_EXTRACT_LIMITS = {
  imageMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  pdfMimeType: "application/pdf",
  maxImageBytes: 5 * 1024 * 1024,
  maxPdfBytes: 10 * 1024 * 1024,
  maxPdfPages: 10,
  /** Lượt đọc mỗi người mỗi ngày, tính theo ngày giờ Việt Nam. */
  dailyQuota: 10,
  /** Cạnh dài tối đa của ảnh sau khi trình duyệt thu nhỏ. */
  maxImageEdgePx: 2000,
} as const;

/** Câu người dùng phải đồng ý trước lần chọn phiếu đầu tiên của phiên. */
export const LAB_EXTRACT_CONSENT_TEXT =
  "Phiếu khám (ảnh hoặc PDF) được gửi tới Claude API (Anthropic) để đọc số và không được lưu lại. Kết quả chỉ để tham khảo, không phải chẩn đoán.";

/**
 * Trường văn bản đi cùng tệp trong request multipart `POST /api/me/lab-results/extract` (tệp ở trường
 * `file`). Multipart gửi chuỗi, nên đồng ý là `"true"`; thiếu hoặc khác thì API trả 400.
 */
export const ExtractLabResultsFieldsSchema = z
  .object({ consent: z.literal("true") })
  .meta({ id: "ExtractLabResultsFields" });
export type ExtractLabResultsFields = z.infer<typeof ExtractLabResultsFieldsSchema>;

export const LabExtractConfidenceSchema = z.enum(["high", "low"]).meta({ id: "LabExtractConfidence" });

/**
 * Một dòng Claude đọc được. Dòng đọc không chắc có `confidence: "low"` và `value: null` để người dùng tự
 * nhập; màn soát tô vàng dòng đó. Không lưu gì cho tới khi người dùng bấm Lưu.
 */
export const ExtractedLabItemSchema = z
  .object({
    analyte: LabAnalyteSchema,
    name: NameSchema.nullable(),
    value: z.number().finite().nullable(),
    unit: UnitSchema.nullable(),
    refLow: z.number().finite().nullable(),
    refHigh: z.number().finite().nullable(),
    refText: RefTextSchema.nullable(),
    /** Dòng nguyên văn trên phiếu để người dùng đối chiếu. */
    rawText: z.string().max(300),
    confidence: LabExtractConfidenceSchema,
  })
  .refine((item) => item.confidence === "high" || item.value === null, {
    message: "Dòng đọc không chắc phải để trống giá trị",
    path: ["value"],
  })
  .meta({ id: "ExtractedLabItem" });
export type ExtractedLabItem = z.infer<typeof ExtractedLabItemSchema>;

export const ExtractLabResultsResponseSchema = z
  .object({
    measuredOn: LocalDateSchema.nullable(),
    labName: LabNameSchema.nullable(),
    items: z.array(ExtractedLabItemSchema).max(LAB_RESULTS_PER_REQUEST_MAX),
    /** Số lượt đọc còn lại trong ngày giờ Việt Nam sau lượt này. */
    remainingToday: z.number().int().min(0).max(LAB_EXTRACT_LIMITS.dailyQuota),
  })
  .meta({ id: "ExtractLabResultsResponse" });
export type ExtractLabResultsResponse = z.infer<typeof ExtractLabResultsResponseSchema>;

/**
 * `GET /api/me/lab-results/extract/status`: màn chụp phiếu dùng để ẩn nút khi tính năng tắt (thiếu khoá Claude
 * API) và hiện số lượt còn lại trước khi chọn tệp. `remainingToday` tính theo ngày giờ Việt Nam.
 */
export const LabExtractStatusResponseSchema = z
  .object({
    enabled: z.boolean(),
    dailyLimit: z.number().int().min(1).max(LAB_EXTRACT_LIMITS.dailyQuota),
    remainingToday: z.number().int().min(0).max(LAB_EXTRACT_LIMITS.dailyQuota),
  })
  .meta({ id: "LabExtractStatusResponse" });
export type LabExtractStatusResponse = z.infer<typeof LabExtractStatusResponseSchema>;
