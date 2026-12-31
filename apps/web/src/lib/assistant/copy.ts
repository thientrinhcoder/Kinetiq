import type { AiChatErrorCode, AiProvider, AiQuota, AiSettings } from "@kinetiq/contracts";
import { formatDate, formatTime, toVnDateKey } from "@/lib/format";
import { ASSISTANT_CONSENT_HREF, ASSISTANT_KEY_HREF, ASSISTANT_MODEL_HREF } from "./links";

/** `NOT_SENT`: câu hỏi chưa chắc tới máy chủ, gửi lại cùng mã là an toàn. */
export type ChatFailure = AiChatErrorCode | "NOT_SENT";

export type FailureAction =
  | { kind: "resend"; label: "Gửi lại" }
  | { kind: "edit"; label: "Sửa câu hỏi" }
  | { kind: "link"; label: string; href: string };

export interface FailureCopy {
  title: string;
  description: string;
  action: FailureAction | null;
}

const PROVIDER_NAMES: Record<AiProvider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  openrouter: "OpenRouter",
};

export function providerName(provider: AiProvider | null | undefined): string {
  return provider ? PROVIDER_NAMES[provider] : "Hãng AI";
}

const RESEND: FailureAction = { kind: "resend", label: "Gửi lại" };

function quotaDescription(quota: AiQuota | null): string {
  if (!quota) return "Bạn đã dùng hết số câu của hôm nay.";
  const resetsAt = Date.parse(quota.resetsAt);
  const day = formatDate(resetsAt).slice(0, 5);
  return `Bạn đã dùng ${quota.used}/${quota.limit} câu. Có lượt mới lúc ${formatTime(resetsAt)}, ${day}.`;
}

/** Câu chữ và nút của một lượt hỏng. Không bao giờ dùng `message` thô của máy chủ. */
export function describeFailure(code: ChatFailure, settings: AiSettings | null, quota: AiQuota | null): FailureCopy {
  const provider = providerName(settings?.provider ?? settings?.ownKey?.provider);
  const lastFour = settings?.ownKey ? ` ••••${settings.ownKey.last4}` : "";
  switch (code) {
    case "AI_KEY_INVALID":
    case "AI_KEY_NO_CREDIT":
    case "AI_MODEL_NOT_FOUND":
      // Lỗi của khoá chung: người dùng không sửa được, nên không chỉ họ tới màn khoá.
      if (settings?.keySource === "default") {
        return {
          title: "Trợ lý đang tạm nghỉ",
          description: "Khoá chung của Kinetiq đang gặp lỗi. Hãy báo người quản trị.",
          action: RESEND,
        };
      }
      if (code === "AI_KEY_INVALID") {
        return {
          title: "Khoá của bạn không dùng được",
          description: `${provider} không nhận khoá${lastFour}. Khoá có thể đã bị xoá hoặc hết hạn.`,
          action: { kind: "link", label: "Đổi khoá", href: ASSISTANT_KEY_HREF },
        };
      }
      if (code === "AI_KEY_NO_CREDIT") {
        return {
          title: `Tài khoản ${provider} hết tiền hoặc hết hạn mức`,
          description: `Nạp thêm trên trang của ${provider} rồi gửi lại.`,
          action: RESEND,
        };
      }
      return {
        title: "Không dùng được mô hình này",
        description: settings?.model
          ? `Khoá của bạn không gọi được ${settings.model}.`
          : "Khoá của bạn không gọi được mô hình đang chọn.",
        action: { kind: "link", label: "Chọn mô hình khác", href: ASSISTANT_MODEL_HREF },
      };
    case "AI_CONSENT_REQUIRED":
      return {
        title: "Chưa bật AI",
        description: "Bật AI trong cài đặt rồi gửi lại câu này.",
        action: { kind: "link", label: "Mở cài đặt", href: ASSISTANT_CONSENT_HREF },
      };
    case "AI_NOT_CONFIGURED":
      return {
        title: "Chưa có khoá AI",
        description: "Máy chủ chưa có khoá chung. Thêm khoá của bạn để dùng trợ lý.",
        action: { kind: "link", label: "Thêm khoá của tôi", href: ASSISTANT_KEY_HREF },
      };
    case "AI_QUOTA_EXCEEDED":
      return {
        title: "Hết lượt hỏi hôm nay",
        description: quotaDescription(quota),
        action:
          settings?.keySource === "own" ? null : { kind: "link", label: "Dùng khoá của tôi", href: ASSISTANT_KEY_HREF },
      };
    case "AI_BUSY":
      return {
        title: "Trợ lý đang trả lời câu khác",
        description: "Đợi câu đó xong rồi gửi lại.",
        action: RESEND,
      };
    case "AI_RATE_LIMITED":
      return {
        title: `${provider} đang giới hạn tốc độ`,
        description: "Đợi khoảng một phút rồi gửi lại.",
        action: RESEND,
      };
    case "AI_REFUSED":
      return {
        title: "Mô hình không trả lời câu này",
        description: "Hãy hỏi cách khác. Nếu bạn lo về sức khoẻ, hãy hỏi bác sĩ.",
        action: { kind: "edit", label: "Sửa câu hỏi" },
      };
    case "AI_UNAVAILABLE":
      return {
        title: "Chưa nhận được câu trả lời",
        description: `${provider} chưa phản hồi. Hãy thử lại sau ít phút.`,
        action: RESEND,
      };
    case "NOT_SENT":
      return {
        title: "Chưa gửi được câu hỏi",
        description: "Kiểm tra kết nối mạng rồi gửi lại.",
        action: RESEND,
      };
  }
}

export interface SetupCopy {
  /** Mã lỗi cùng nguyên nhân, để không nói hai lần khi tin cuối đã báo. */
  cause: AiChatErrorCode;
  title: string;
  description: string;
  action: { label: string; href: string };
}

/** Việc phải làm trước khi hỏi được; `null` khi trợ lý đã sẵn sàng. */
export function describeSetup(settings: AiSettings): SetupCopy | null {
  if (!settings.consent.processing) {
    return {
      cause: "AI_CONSENT_REQUIRED",
      title: "Bật AI để bắt đầu",
      description:
        "Trợ lý cần gửi số liệu sức khoẻ của bạn tới hãng AI để trả lời. Hãy đọc thông báo và quyết định trong cài đặt.",
      action: { label: "Xem và quyết định", href: ASSISTANT_CONSENT_HREF },
    };
  }
  if (settings.keySource === "none") {
    return {
      cause: "AI_NOT_CONFIGURED",
      title: "Chưa có khoá AI",
      description:
        "Máy chủ Kinetiq chưa có khoá chung. Bạn có thể thêm khoá của mình; hãng AI tính tiền cho bạn.",
      action: { label: "Thêm khoá của tôi", href: ASSISTANT_KEY_HREF },
    };
  }
  if (settings.ownKey?.status === "invalid") {
    return {
      cause: "AI_KEY_INVALID",
      title: "Khoá của bạn không dùng được",
      description: `${providerName(settings.ownKey.provider)} không nhận khoá ••••${settings.ownKey.last4}. Kinetiq không tự chuyển sang khoá khác.`,
      action: { label: "Đổi khoá", href: ASSISTANT_KEY_HREF },
    };
  }
  return null;
}

/** Dòng lượt dưới tiêu đề; `null` khi chưa hỏi được nên số lượt không có nghĩa. */
export function quotaLine(settings: AiSettings | null, quota: AiQuota | null): string | null {
  if (!settings || !quota || !settings.consent.processing || settings.keySource === "none") return null;
  return quota.remaining > 0
    ? `Còn ${quota.remaining}/${quota.limit} câu hôm nay`
    : `Hết lượt, có lại lúc ${formatTime(Date.parse(quota.resetsAt))}`;
}

/** Dòng thứ tư cần lịch sử nhiều tuần, nên chỉ gợi ý khi người dùng đã cho đọc lịch sử. */
export function suggestedQuestions(historyAllowed: boolean): string[] {
  return [
    "Đêm qua tôi ngủ thế nào?",
    "Hôm nay nên tập nặng hay nghỉ?",
    "Vì sao Hồi phục hôm nay như vậy?",
    historyAllowed ? "So tuần này với tuần trước" : "Tối nay nên đi ngủ lúc mấy giờ?",
  ];
}

/** `Hôm nay 08:42` hoặc `14/12/2026`. */
export function conversationTime(updatedAt: string, now: number = Date.now()): string {
  const at = Date.parse(updatedAt);
  return toVnDateKey(at) === toVnDateKey(now) ? `Hôm nay ${formatTime(at)}` : formatDate(at);
}
