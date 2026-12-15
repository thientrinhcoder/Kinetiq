import {
  AGENT_PROFILE_LIMITS,
  AGENT_PROFILE_PREGNANT_MALE_MESSAGE,
  AgentProfileSchema,
  HEALTH_CONDITIONS,
  PutAgentProfileRequestSchema,
  type AgentProfile,
  type HealthCondition,
  type HrMedication,
  type InjuryArea,
  type PutAgentProfileRequest,
  type Sex,
} from "@kinetiq/contracts";
import { createApiClient, defineEndpoint, isApiClientError, type ApiClient } from "@/lib/api";

/*
 * Mục "Giới hạn khi tập" của thẻ Hồ sơ sức khoẻ (docs/design/safety-profile.md): gọi `GET`/`PUT
 * /api/me/agent-profile`, nhãn tiếng Việt, bản nháp của biểu mẫu, kiểm tra trước khi gửi và dịch lỗi API. Hàm thuần
 * trừ hai hàm gọi API. Dữ liệu chỉ dùng để điều chỉnh khuyến nghị tập luyện; không có ô tên thuốc, liều, chẩn đoán.
 */

export const agentProfileEndpoints = {
  get: defineEndpoint({ method: "GET", path: "/api/me/agent-profile", response: AgentProfileSchema }),
  put: defineEndpoint<AgentProfile, PutAgentProfileRequest>({
    method: "PUT",
    path: "/api/me/agent-profile",
    request: PutAgentProfileRequestSchema,
    response: AgentProfileSchema,
  }),
};

/** Hồ sơ an toàn của người đang đăng nhập; chưa lưu lần nào thì API trả mặc định với `updatedAt: null`. */
export function fetchAgentProfile(client: ApiClient = createApiClient()): Promise<AgentProfile> {
  return client.call(agentProfileEndpoints.get);
}

/** Thay cả hồ sơ. API xoá bản sáng đã lưu của hôm nay nên màn Hôm nay dựng lại theo hồ sơ mới ở lần mở sau. */
export function saveAgentProfile(request: PutAgentProfileRequest, client: ApiClient = createApiClient()): Promise<AgentProfile> {
  return client.call(agentProfileEndpoints.put, { body: request });
}

export const SAFETY_NOTICE =
  "Kinetiq chỉ dùng các mục này để điều chỉnh khuyến nghị tập luyện. Không thay lời khuyên của bác sĩ.";
export const SAFETY_FORM_NOTICE =
  "Kinetiq chỉ dùng các mục này để điều chỉnh khuyến nghị tập luyện. Không lưu tên thuốc, không thay lời khuyên của bác sĩ.";
export const SAFETY_SAVED_MESSAGE = "Đã lưu giới hạn khi tập. Màn Hôm nay dựng lại lời khuyên theo hồ sơ mới.";

export const HR_MEDICATION_LABELS: Readonly<Record<HrMedication, string>> = {
  none: "Không dùng",
  beta_blocker: "Nhóm chẹn beta",
  other_rate_control: "Thuốc kiểm soát nhịp tim khác",
  unspecified: "Có dùng, không rõ nhóm",
};

/** Nhãn dài hơn trong biểu mẫu cho lựa chọn "không rõ nhóm". */
export const HR_MEDICATION_FORM_LABELS: Readonly<Record<HrMedication, string>> = {
  ...HR_MEDICATION_LABELS,
  unspecified: "Có dùng thuốc tim mạch, không rõ nhóm",
};

export const HR_MEDICATION_HINT =
  'Không cần ghi tên thuốc. Chọn khác "Không dùng" thì lời khuyên dùng mức gắng sức 0–10 thay nhịp/phút.';

export const CONDITION_LABELS: Readonly<Record<HealthCondition, string>> = {
  cardiovascular: "Bệnh tim mạch",
  hypertension: "Tăng huyết áp",
  diabetes: "Tiểu đường",
  asthma: "Hen hoặc COPD",
  other: "Bệnh khác",
};

export const INJURY_AREA_LABELS: Readonly<Record<InjuryArea, string>> = {
  knee: "Đầu gối",
  ankle: "Cổ chân",
  lower_back: "Lưng dưới",
  shoulder: "Vai",
  wrist: "Cổ tay",
  other: "Vùng khác",
};

export const INJURY_HINT = `Tối đa ${AGENT_PROFILE_LIMITS.injuriesMax} chấn thương. Lời khuyên đổi môn có tải lên vùng đó và luôn nhắc dừng nếu đau tăng.`;
export const PREGNANCY_HINT = "Không kê vùng 4–5, Strain mục tiêu tối đa 10.";

/** Gợi ý theo bệnh nền đã chọn (thứ tự hợp đồng, bỏ trùng); chưa chọn gì thì rỗng. */
export function conditionHints(conditions: readonly HealthCondition[]): string[] {
  const hints: string[] = [];
  if (conditions.includes("cardiovascular") || conditions.includes("hypertension")) {
    hints.push("Không kê vùng 4–5, Strain mục tiêu tối đa 12.");
  }
  if (conditions.includes("diabetes")) hints.push("Nhắc mang đồ ăn có đường nhanh khi tập trên 45 phút.");
  if (conditions.includes("asthma")) hints.push("Không kê vùng 5, nhắc khởi động 10–15 phút.");
  return hints;
}

/** Ô thai kỳ ẩn khi giới tính là nam; chưa trả lời giới tính hoặc chưa tải được hồ sơ thì vẫn hiện. */
export function showsPregnancy(sex: Sex | null): boolean {
  return sex !== "male";
}

export interface SafetyRow {
  key: "hrMedication" | "conditions" | "injuries" | "pregnant";
  label: string;
  value: string;
  explanation: string | null;
}

/** Bốn dòng trong thẻ `/toi` (ba dòng khi giới tính nam). */
export function buildSafetyRows(profile: AgentProfile, sex: Sex | null): SafetyRow[] {
  const injuryNotes = profile.injuries.map((injury) => injury.note).filter((note): note is string => note !== null);
  const rows: SafetyRow[] = [
    {
      key: "hrMedication",
      label: "Thuốc ảnh hưởng nhịp tim",
      value: HR_MEDICATION_LABELS[profile.hrMedication],
      explanation: profile.hrMedication === "none" ? null : "Lời khuyên dùng mức gắng sức 0–10 thay nhịp/phút.",
    },
    {
      key: "conditions",
      label: "Bệnh nền",
      value:
        profile.conditions.length === 0
          ? "Không có"
          : HEALTH_CONDITIONS.filter((c) => profile.conditions.includes(c))
              .map((c) => CONDITION_LABELS[c])
              .join(", "),
      explanation: null,
    },
    {
      key: "injuries",
      label: "Chấn thương",
      value:
        profile.injuries.length === 0
          ? "Không có"
          : [...new Set(profile.injuries.map((injury) => (injury.area === "other" ? (injury.note ?? "") : INJURY_AREA_LABELS[injury.area])))]
              .filter(Boolean)
              .join(", "),
      explanation: injuryNotes.length > 0 ? injuryNotes.join("; ") : null,
    },
  ];
  if (showsPregnancy(sex)) {
    rows.push({ key: "pregnant", label: "Thai kỳ", value: profile.pregnant ? "Có" : "Không", explanation: null });
  }
  return rows;
}

export interface InjuryDraft {
  /** Khoá ổn định của dòng trong biểu mẫu (không gửi lên API). */
  key: string;
  area: InjuryArea;
  note: string;
}

export interface SafetyDraft {
  hrMedication: HrMedication;
  conditions: HealthCondition[];
  injuries: InjuryDraft[];
  pregnant: boolean;
}

let draftKeySeq = 0;
/** Khoá mới cho một dòng chấn thương. */
export function newInjuryKey(): string {
  draftKeySeq += 1;
  return `chan-thuong-${draftKeySeq}`;
}

export function draftFromProfile(profile: AgentProfile): SafetyDraft {
  return {
    hrMedication: profile.hrMedication,
    conditions: HEALTH_CONDITIONS.filter((c) => profile.conditions.includes(c)),
    injuries: profile.injuries.map((injury) => ({ key: newInjuryKey(), area: injury.area, note: injury.note ?? "" })),
    pregnant: profile.pregnant,
  };
}

/** Bật hoặc tắt một bệnh nền, giữ thứ tự hợp đồng. */
export function toggleCondition(conditions: readonly HealthCondition[], condition: HealthCondition): HealthCondition[] {
  const next = new Set(conditions);
  if (next.has(condition)) next.delete(condition);
  else next.add(condition);
  return HEALTH_CONDITIONS.filter((c) => next.has(c));
}

/** Số ký tự của ghi chú như API đếm: sau khi bỏ khoảng trắng hai đầu. */
export function noteLength(note: string): number {
  return note.trim().length;
}

export const INJURY_NOTE_MAX = AGENT_PROFILE_LIMITS.injuryNoteMax;
export const INJURIES_MAX = AGENT_PROFILE_LIMITS.injuriesMax;

/** Bộ đếm `12/80`, và câu báo khi vừa đủ 80 ký tự (chưa phải lỗi). */
export function noteCounter(note: string): { text: string; atLimit: boolean; over: boolean } {
  const length = noteLength(note);
  return { text: `${length}/${INJURY_NOTE_MAX}`, atLimit: length === INJURY_NOTE_MAX, over: length > INJURY_NOTE_MAX };
}

export const NOTE_AT_LIMIT_MESSAGE = `Đã đủ ${INJURY_NOTE_MAX} ký tự.`;
export const NOTE_TOO_LONG_MESSAGE = `Ghi chú tối đa ${INJURY_NOTE_MAX} ký tự.`;
export const OTHER_NEEDS_NOTE_MESSAGE = "Chấn thương vùng khác cần ghi chú.";
export const DUPLICATE_INJURY_MESSAGE = "Chấn thương này đã có ở trên.";

/** Lỗi theo dòng chấn thương (`key`) và lỗi chung của biểu mẫu. */
export interface SafetyErrors {
  injuries: Record<string, string>;
  form: string | null;
}

export function hasErrors(errors: SafetyErrors): boolean {
  return errors.form !== null || Object.keys(errors.injuries).length > 0;
}

/** Kiểm tra trước khi gửi, cùng luật với hợp đồng: ghi chú ≤ 80, vùng khác cần ghi chú, không trùng, thai kỳ. */
export function validateDraft(draft: SafetyDraft, sex: Sex | null): SafetyErrors {
  const injuries: Record<string, string> = {};
  const seen = new Set<string>();
  for (const injury of draft.injuries) {
    const note = injury.note.trim();
    if (note.length > INJURY_NOTE_MAX) injuries[injury.key] = NOTE_TOO_LONG_MESSAGE;
    else if (injury.area === "other" && note.length === 0) injuries[injury.key] = OTHER_NEEDS_NOTE_MESSAGE;
    else {
      const identity = `${injury.area}|${note.toLocaleLowerCase("vi")}`;
      if (seen.has(identity)) injuries[injury.key] = DUPLICATE_INJURY_MESSAGE;
      seen.add(identity);
    }
  }
  const form =
    draft.injuries.length > INJURIES_MAX
      ? `Tối đa ${INJURIES_MAX} chấn thương.`
      : draft.pregnant && sex === "male"
        ? AGENT_PROFILE_PREGNANT_MALE_MESSAGE
        : null;
  return { injuries, form };
}

/** Thân `PUT`: ghi chú cắt khoảng trắng, ô trống gửi `null`; giới tính nam không bao giờ gửi thai kỳ. */
export function requestFromDraft(draft: SafetyDraft, sex: Sex | null): PutAgentProfileRequest {
  return {
    hrMedication: draft.hrMedication,
    conditions: [...draft.conditions],
    injuries: draft.injuries.map((injury) => {
      const note = injury.note.trim();
      return { area: injury.area, note: note.length > 0 ? note : null };
    }),
    pregnant: showsPregnancy(sex) ? draft.pregnant : false,
  };
}

/** Không đổi gì so với hồ sơ đang lưu thì không gọi API. */
export function isUnchanged(profile: AgentProfile, request: PutAgentProfileRequest): boolean {
  const current: PutAgentProfileRequest = {
    hrMedication: profile.hrMedication,
    conditions: HEALTH_CONDITIONS.filter((c) => profile.conditions.includes(c)),
    injuries: profile.injuries.map((injury) => ({ area: injury.area, note: injury.note })),
    pregnant: profile.pregnant,
  };
  return JSON.stringify(current) === JSON.stringify(request);
}

/** Câu lỗi khi lưu: 400 của API giữ nguyên câu tiếng Việt (ghi chú dài, thai kỳ với giới tính nam). */
export function saveErrorMessage(error: unknown): string {
  if (!isApiClientError(error)) return "Chưa lưu được giới hạn khi tập. Vui lòng thử lại.";
  if (error.kind === "http" && error.status === 400) {
    const detail = error.details.find((d) => d.message)?.message;
    if (detail?.includes("Ghi chú")) return NOTE_TOO_LONG_MESSAGE;
    return detail ?? error.userMessage;
  }
  return error.userMessage;
}

