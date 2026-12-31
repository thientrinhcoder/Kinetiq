import {
  AI_CONSENT_VERSION,
  AI_LIMITS,
  AiModelIdSchema,
  type AiAddressForm,
  type AiChatErrorCode,
  type AiKeyStatus,
  type AiProvider,
  type AiProviderOption,
  type AiSettings,
} from "@kinetiq/contracts";
import { isAiOn, PROVIDER_NAMES } from "@/lib/ai-settings";
import { isApiClientError } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/format";

/*
 * Chữ và quy tắc thuần của trang cài đặt trợ lý (docs/design/assistant-settings.md). Không phụ thuộc React. Khoá API
 * chỉ đi qua `validateApiKey` để kiểm hình thức; không hàm nào ở đây giữ hay in khoá.
 */

export { isAiOn, PROVIDER_NAMES };

/** Từng đồng ý bản thông báo cũ nên phải đọc lại. */
export const isConsentOutdated = ({ consent }: Pick<AiSettings, "consent">): boolean =>
  consent.acceptedAt !== null && consent.version !== AI_CONSENT_VERSION;

export function consentNotice(provider: AiProvider | null): string {
  const vendor =
    provider === null
      ? "hãng AI bạn chọn"
      : provider === "openrouter"
        ? "OpenRouter và hãng làm mô hình bạn chọn"
        : PROVIDER_NAMES[provider];
  return `Khi bật, Kinetiq gửi số liệu sức khoẻ, hồ sơ an toàn, điều trợ lý ghi nhớ và câu bạn hỏi tới ${vendor} để viết câu trả lời. Kinetiq không gửi tên, email hay khoá Garmin. Máy chủ của hãng đặt ở nước ngoài và giữ dữ liệu theo chính sách của hãng, thường tới 30 ngày; nội dung bị hệ thống an toàn gắn cờ có thể lâu hơn. Bạn tắt được bất cứ lúc nào.`;
}

export const CONSENT_DATA_ITEMS = [
  "Điểm và chỉ số trong ngày, giờ ngủ và giờ dậy, cân nặng khi có",
  "Buổi tập trong ngày: môn, giờ, thời lượng, quãng đường, nhịp tim",
  "Nhật ký trong ngày và ghi chú của bạn, trừ mục riêng tư",
  "Lời khuyên, buổi tập được gợi ý và lưu ý an toàn của Kinetiq",
  "Hồ sơ an toàn: thuốc ảnh hưởng nhịp tim, thai kỳ, bệnh nền, chấn thương",
  "Mục tiêu, cách xưng hô và những điều trợ lý đã ghi nhớ",
  "Câu bạn hỏi và nội dung cuộc trò chuyện đang mở",
  "Mức nền, số các ngày trước, tải tập và ảnh hưởng thói quen, chỉ khi bật đọc lịch sử",
] as const;

/** `08:12, 15/12/2026` theo giờ Việt Nam. */
export function formatMoment(iso: string): string {
  const date = new Date(iso);
  return `${formatTime(date)}, ${formatDate(date)}`;
}

export interface EntryBadge {
  tone: "neutral" | "low";
  icon: "none" | "warning" | "check";
  label: string;
}

/** Huy hiệu của dòng "Cài đặt trợ lý" ở `/toi`: điều kiện đầu tiên đúng thì dùng. */
export function entryBadge(settings: AiSettings): EntryBadge {
  if (!isAiOn(settings)) return { tone: "neutral", icon: "none", label: "Đang tắt" };
  if (settings.keySource === "none") return { tone: "neutral", icon: "none", label: "Chưa có khoá" };
  if (settings.ownKey?.status === "invalid") return { tone: "low", icon: "warning", label: "Khoá không dùng được" };
  if (settings.ownKey?.status === "no_credit") return { tone: "low", icon: "warning", label: "Hết hạn mức" };
  return { tone: "neutral", icon: "check", label: "Đang bật" };
}

export const KEY_STATUS_LABELS: Record<AiKeyStatus, string> = {
  active: "Dùng được",
  invalid: "Không dùng được",
  no_credit: "Hết hạn mức",
};

export function keyStatusDetail(status: AiKeyStatus, provider: AiProvider, defaultAvailable: boolean): string | null {
  const name = PROVIDER_NAMES[provider];
  switch (status) {
    case "active":
      return null;
    case "invalid":
      return `${name} không nhận khoá này. AI đang tạm dừng; Kinetiq không tự chuyển sang khoá khác. ${
        defaultAvailable ? "Hãy đổi khoá hoặc xoá để dùng khoá của Kinetiq." : "Hãy đổi khoá."
      }`;
    case "no_credit":
      return `Tài khoản ${name} hết tiền hoặc chạm hạn mức. Nạp thêm trên trang của ${name}; lần hỏi kế tiếp Kinetiq sẽ thử lại.`;
  }
}

export function deleteKeyDescription(key: { provider: AiProvider; last4: string }, defaultAvailable: boolean): string {
  const name = PROVIDER_NAMES[key.provider];
  const after = defaultAvailable
    ? "bị xoá khỏi Kinetiq. Từ câu hỏi sau, số liệu của bạn được gửi bằng khoá của Kinetiq."
    : "bị xoá khỏi Kinetiq và trợ lý ngừng trả lời cho tới khi có khoá mới.";
  return `Khoá ••••${key.last4} ${after} Khoá vẫn còn ở ${name}; hãy xoá cả ở đó nếu không dùng nữa.`;
}

export function keySavedMessage(settings: AiSettings): string | null {
  const { ownKey } = settings;
  if (!ownKey) return null;
  const saved = `Đã lưu khoá ${PROVIDER_NAMES[ownKey.provider]} ••••${ownKey.last4}.`;
  return isAiOn(settings) ? `${saved} Từ giờ trợ lý dùng khoá này.` : `${saved} Bật AI ở trên để bắt đầu dùng.`;
}

export const ADDRESS_FORM_LABELS: Record<AiAddressForm, string> = {
  ban: "Bạn",
  anh: "Anh",
  chi: "Chị",
  em: "Em",
  co: "Cô",
  chu: "Chú",
  bac: "Bác",
};

/** `Xoá ghi nhớ: Không thích chạy ngoà…`: 20 ký tự đầu, đếm theo chữ nhìn thấy. */
export function memoryLabel(content: string): string {
  const letters = [...content];
  return `Xoá ghi nhớ: ${letters.length > 20 ? `${letters.slice(0, 20).join("").trimEnd()}…` : content}`;
}

/** Lỗi hình thức của khoá, kiểm trước khi gọi API. */
export function validateApiKey(raw: string): string | undefined {
  const key = raw.trim();
  if (key === "") return "Dán khoá API vào ô này.";
  if (!/^[\x21-\x7e]+$/.test(key)) return "Khoá API không được có khoảng trắng hay dấu tiếng Việt.";
  if (key.length < AI_LIMITS.apiKeyMin) return "Khoá quá ngắn, hãy chép lại toàn bộ.";
  if (key.length > AI_LIMITS.apiKeyMax) return "Khoá quá dài, hãy chép lại đúng khoá.";
  return undefined;
}

/** Lựa chọn ở ô Mô hình: một mã trong danh sách, hoặc mã tự nhập. */
export interface ModelChoice {
  selected: string;
  custom: string;
}
/** Giá trị của dòng `Mã khác…`; có dấu cách nên không bao giờ trùng một mã mô hình thật. */
export const CUSTOM_MODEL = "ma khac";

export const modelOf = (choice: ModelChoice): string =>
  choice.selected === CUSTOM_MODEL ? choice.custom.trim() : choice.selected;

export function validateModel(choice: ModelChoice): string | undefined {
  const model = modelOf(choice);
  if (model === "") return "Nhập mã mô hình.";
  return AiModelIdSchema.safeParse(model).success ? undefined : "Mã chỉ gồm chữ không dấu, số và các dấu . _ : / -";
}

export const customModelHint = (option: AiProviderOption): string =>
  `Chép đúng mã từ trang của ${PROVIDER_NAMES[option.id]}, ví dụ ${
    option.id === "openrouter" ? "deepseek/deepseek-chat" : option.defaultModel
  }.`;

/** Kết quả hỏng của một lần kiểm tra khoá với hãng. `model` hiện dưới ô mô hình, còn lại là dải trên ô khoá. */
export type KeyFailure =
  | { at: "model"; message: string }
  | { at: "notice"; tone: "danger" | "info"; offline: boolean; title: string; description: string; focus: "key" | "submit" };

export const offlineFailure: KeyFailure = {
  at: "notice",
  tone: "info",
  offline: true,
  title: "Bạn đang ngoại tuyến",
  description: "Khoá chưa được gửi đi.",
  focus: "submit",
};

const aiCodeOf = (error: unknown): AiChatErrorCode | undefined => (isApiClientError(error) ? error.aiCode : undefined);

/** 429 của chính Kinetiq (kiểm tra khoá quá nhanh), khác `AI_RATE_LIMITED` là hãng giới hạn. */
const isOwnThrottle = (error: unknown): boolean =>
  isApiClientError(error) && error.kind === "rate_limited" && error.aiCode === undefined;

export function keyFailure(error: unknown, provider: AiProvider): KeyFailure {
  if (isApiClientError(error) && error.kind === "network" && typeof navigator !== "undefined" && !navigator.onLine) {
    return offlineFailure;
  }
  const name = PROVIDER_NAMES[provider];
  const notice = { at: "notice", tone: "danger", offline: false, focus: "submit" } as const;
  if (isOwnThrottle(error)) {
    return {
      ...notice,
      tone: "info",
      title: "Bạn kiểm tra khoá quá nhanh",
      description: "Đợi khoảng một phút rồi kiểm tra lại. Khoá chưa được lưu.",
    };
  }
  switch (aiCodeOf(error)) {
    case "AI_KEY_INVALID":
      return {
        ...notice,
        title: `${name} không nhận khoá này`,
        description: "Khoá có thể bị chép thiếu, đã xoá hoặc thuộc hãng khác. Khoá chưa được lưu.",
        focus: "key",
      };
    case "AI_KEY_NO_CREDIT":
      return {
        ...notice,
        title: `Tài khoản ${name} chưa có tiền hoặc hết hạn mức`,
        description: `Nạp tiền hoặc tăng hạn mức trên trang của ${name} rồi kiểm tra lại. Khoá chưa được lưu.`,
      };
    case "AI_MODEL_NOT_FOUND":
      return { at: "model", message: "Khoá này không dùng được mô hình đã chọn. Hãy chọn mô hình khác." };
    case "AI_RATE_LIMITED":
      return {
        ...notice,
        tone: "info",
        title: `${name} đang giới hạn tốc độ`,
        description: "Đợi khoảng một phút rồi kiểm tra lại. Khoá chưa được lưu.",
      };
    default:
      return {
        ...notice,
        title: "Chưa kiểm tra được khoá",
        description: `${name} hoặc máy chủ Kinetiq chưa phản hồi. Khoá chưa được lưu, hãy thử lại sau ít phút.`,
      };
  }
}

/** Khoá đã bị xoá (404) hoặc thay (409) ở nơi khác trong lúc đổi mô hình: cài đặt trên màn không còn đúng. */
export const isKeyReplaced = (error: unknown): boolean =>
  isApiClientError(error) && (error.status === 404 || error.status === 409);

/** Lý do đổi mô hình không được; mô hình đang lưu luôn giữ nguyên. */
export function modelChangeError(error: unknown, provider: AiProvider): string {
  const name = PROVIDER_NAMES[provider];
  if (isOwnThrottle(error)) return "Bạn thao tác quá nhanh. Mô hình cũ vẫn được giữ, hãy thử lại sau khoảng một phút.";
  switch (aiCodeOf(error)) {
    case "AI_MODEL_NOT_FOUND":
      return "Khoá của bạn không dùng được mô hình này. Mô hình cũ vẫn được giữ.";
    case "AI_KEY_INVALID":
      return `${name} không nhận khoá này. Mô hình cũ vẫn được giữ.`;
    case "AI_KEY_NO_CREDIT":
      return `Tài khoản ${name} hết tiền hoặc chạm hạn mức. Mô hình cũ vẫn được giữ.`;
    case "AI_RATE_LIMITED":
      return `${name} đang giới hạn tốc độ. Mô hình cũ vẫn được giữ, hãy thử lại sau khoảng một phút.`;
    default:
      return "Chưa đổi được mô hình. Mô hình cũ vẫn được giữ, hãy thử lại sau ít phút.";
  }
}
