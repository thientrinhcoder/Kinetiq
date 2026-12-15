import { z } from "zod";
import { IsoDateTimeSchema } from "./common.js";
import type { Sex } from "./scores.js";

// Hồ sơ an toàn của trợ lý (`/api/me/agent-profile`, Spec §10.9): thuốc ảnh hưởng nhịp tim, bệnh nền, chấn thương
// và thai kỳ. Mỗi người một hồ sơ; chưa có dòng thì API trả `DEFAULT_AGENT_PROFILE`. Tuổi dưới 18 tính từ
// `profiles.birth_year`, không phải trường ở đây. Lớp lọc an toàn chỉ đọc các trường này để siết bài tập; lời
// khuyên không bao giờ nêu tên thuốc, liều hay chẩn đoán. Danh mục bệnh nền cần người có chuyên môn y tế duyệt
// trước khi mở cho người ngoài gia đình.

/** Giới hạn dùng chung cho API, web và ràng buộc database. */
export const AGENT_PROFILE_LIMITS = {
  /** Độ dài tối đa ghi chú một chấn thương (ký tự). */
  injuryNoteMax: 80,
  /** Số chấn thương tối đa trong một hồ sơ. */
  injuriesMax: 10,
} as const;

/**
 * Thuốc ảnh hưởng nhịp tim: `beta_blocker` (nhóm chẹn beta), `other_rate_control` (thuốc kiểm soát nhịp khác),
 * `unspecified` (có dùng thuốc tim mạch nhưng không rõ nhóm). Ba giá trị khác `none` đều đổi khoảng nhịp/phút
 * sang thang gắng sức RPE.
 */
export const HR_MEDICATIONS = ["none", "beta_blocker", "other_rate_control", "unspecified"] as const;
export const HrMedicationSchema = z.enum(HR_MEDICATIONS).meta({ id: "HrMedication" });
export type HrMedication = z.infer<typeof HrMedicationSchema>;

/** Bệnh nền: tim mạch, tăng huyết áp, tiểu đường, hen hoặc COPD, khác. */
export const HEALTH_CONDITIONS = ["cardiovascular", "hypertension", "diabetes", "asthma", "other"] as const;
export const HealthConditionSchema = z.enum(HEALTH_CONDITIONS).meta({ id: "HealthCondition" });
export type HealthCondition = z.infer<typeof HealthConditionSchema>;

/** Vùng chấn thương: đầu gối, cổ chân, lưng dưới, vai, cổ tay, khác. */
export const INJURY_AREAS = ["knee", "ankle", "lower_back", "shoulder", "wrist", "other"] as const;
export const InjuryAreaSchema = z.enum(INJURY_AREAS).meta({ id: "InjuryArea" });
export type InjuryArea = z.infer<typeof InjuryAreaSchema>;

/**
 * Một chấn thương: vùng và ghi chú ngắn (ví dụ `đầu gối phải`), tối đa 80 ký tự sau khi bỏ khoảng trắng hai đầu.
 * Vùng `other` bắt buộc có ghi chú để lớp lọc và người đọc biết là vùng nào.
 */
export const AgentInjurySchema = z
  .object({
    area: InjuryAreaSchema,
    note: z.string().trim().min(1).max(AGENT_PROFILE_LIMITS.injuryNoteMax).nullable(),
  })
  .strict()
  .refine((injury) => injury.area !== "other" || injury.note !== null, {
    message: "Chấn thương vùng khác cần ghi chú",
    path: ["note"],
  })
  .meta({ id: "AgentInjury" });
export type AgentInjury = z.infer<typeof AgentInjurySchema>;

const conditionsSchema = z
  .array(HealthConditionSchema)
  .max(HEALTH_CONDITIONS.length)
  .refine((list) => new Set(list).size === list.length, { message: "Bệnh nền bị trùng" });

const injuriesSchema = z.array(AgentInjurySchema).max(AGENT_PROFILE_LIMITS.injuriesMax);

/** `GET /api/me/agent-profile`. `updatedAt` null khi người dùng chưa lưu hồ sơ lần nào (đang dùng mặc định). */
export const AgentProfileSchema = z
  .object({
    hrMedication: HrMedicationSchema,
    conditions: conditionsSchema,
    injuries: injuriesSchema,
    pregnant: z.boolean(),
    updatedAt: IsoDateTimeSchema.nullable(),
  })
  .meta({ id: "AgentProfile" });
export type AgentProfile = z.infer<typeof AgentProfileSchema>;

/** Hồ sơ khi người dùng chưa có dòng `agent_profiles`: không thuốc, không bệnh nền, không chấn thương. */
export const DEFAULT_AGENT_PROFILE: AgentProfile = {
  hrMedication: "none",
  conditions: [],
  injuries: [],
  pregnant: false,
  updatedAt: null,
};

/**
 * `PUT /api/me/agent-profile`: thay cả hồ sơ. Ràng buộc theo giới tính (`pregnant` chỉ khi giới tính khác nam)
 * cần `profiles.sex` nên API kiểm bằng `agentProfilePregnancyIssue` sau khi đọc hồ sơ.
 */
export const PutAgentProfileRequestSchema = z
  .object({
    hrMedication: HrMedicationSchema,
    conditions: conditionsSchema,
    injuries: injuriesSchema,
    pregnant: z.boolean(),
  })
  .strict()
  .meta({ id: "PutAgentProfileRequest" });
export type PutAgentProfileRequest = z.infer<typeof PutAgentProfileRequestSchema>;

export const AGENT_PROFILE_PREGNANT_MALE_MESSAGE = "Hồ sơ giới tính nam không đặt được thai kỳ";

/** Lỗi tiếng Việt khi `pregnant = true` mà giới tính là nam; `null` khi hợp lệ. */
export function agentProfilePregnancyIssue(pregnant: boolean, sex: Sex): string | null {
  return pregnant && sex === "male" ? AGENT_PROFILE_PREGNANT_MALE_MESSAGE : null;
}
