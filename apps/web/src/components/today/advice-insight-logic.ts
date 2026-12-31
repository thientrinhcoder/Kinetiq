import type { AdviceInsight, AiProvider, AiSettings, DayAdvice } from "@kinetiq/contracts";
import { isAiOn, PROVIDER_NAMES } from "@/lib/ai-settings";
import { isApiClientError } from "@/lib/api";
import type { InsightFailure } from "@/lib/today/insight-marks";

/*
 * Quy tắc của khối nhận định AI trong thẻ khuyến nghị (docs/design/advice-insight.md). Không phụ thuộc React. Máy chủ
 * dựng trang quyết định có chừa chỗ hay không (`insightPlan`); trình duyệt không tự thêm khối về sau.
 */

export type InsightMode =
  | { kind: "none" }
  | { kind: "ready"; insight: AdviceInsight; headline: string }
  /** Chừa khối và xin nhận định một lần sau khi trang hiện. */
  | { kind: "request" }
  | { kind: "failed"; failure: InsightFailure };

export interface InsightPlan {
  mode: InsightMode;
  /** Có nút "Viết lại": chỉ khung hiện tại của hôm nay, khi AI đang bật và có khoá. */
  canRewrite: boolean;
  /** Gợi ý mở quyền đọc lịch sử khi nhận định chỉ viết từ số trong ngày. */
  suggestHistory: boolean;
  /** Đang dùng khoá riêng: hỏng thì hỏi lại trạng thái khoá để nói đúng lý do. */
  ownKey: boolean;
}

type PlannedAdvice = Pick<DayAdvice, "headline" | "date" | "window" | "availableWindows" | "insight" | "aiStatus">;

const isCurrentWindow = (advice: PlannedAdvice, today: string): boolean =>
  advice.date === today && advice.availableWindows.at(-1) === advice.window;

function modeOf(advice: PlannedAdvice, settings: AiSettings | null, usable: boolean): InsightMode {
  if (advice.insight) return { kind: "ready", insight: advice.insight, headline: advice.headline };
  if (!usable || settings === null) return { kind: "none" };
  switch (advice.aiStatus) {
    case "available":
      return { kind: "request" };
    case "quota":
      return { kind: "failed", failure: "quota" };
    case "error":
      return { kind: "failed", failure: settings.ownKey && settings.ownKey.status !== "active" ? "key" : "error" };
    default:
      return { kind: "none" };
  }
}

export function insightPlan(advice: PlannedAdvice, settings: AiSettings | null, today: string): InsightPlan {
  const usable =
    settings !== null &&
    isCurrentWindow(advice, today) &&
    isAiOn(settings) &&
    settings.keySource !== "none" &&
    settings.ownKey?.status !== "invalid";
  return {
    mode: modeOf(advice, settings, usable),
    canRewrite: usable,
    suggestHistory: settings !== null && isAiOn(settings) && !settings.consent.history,
    ownKey: settings?.keySource === "own",
  };
}

/** Lời mời ở cuối thẻ: chỉ người chưa từng quyết định, chỉ hôm nay, có khoá để dùng và thẻ không có cảnh báo. */
export function showsAiInvite(
  advice: Pick<DayAdvice, "date" | "alerts" | "insight">,
  settings: AiSettings | null,
  today: string,
): boolean {
  return (
    settings !== null &&
    advice.date === today &&
    advice.alerts.length === 0 &&
    !advice.insight &&
    !settings.consent.processing &&
    settings.consent.acceptedAt === null &&
    (settings.defaultAvailable || settings.ownKey !== null)
  );
}

export type InsightOutcome =
  | { kind: "ready"; insight: AdviceInsight; headline: string }
  | { kind: "failed"; failure: InsightFailure | "unknown" };

/**
 * Kết quả của `POST /api/me/ai/advice`. Phản hồi của ngày hay khung khác bị bỏ. `unknown` là hỏng chưa rõ do khoá hay
 * do hãng: nơi gọi đọc trạng thái khoá riêng rồi mới quyết định.
 */
export function outcomeOf(
  response: Pick<DayAdvice, "headline" | "date" | "window" | "insight" | "aiStatus">,
  asked: Pick<DayAdvice, "date" | "window">,
): InsightOutcome {
  if (response.date !== asked.date || response.window !== asked.window) return { kind: "failed", failure: "error" };
  if (response.aiStatus === "quota") return { kind: "failed", failure: "quota" };
  if (response.aiStatus === "error") return { kind: "failed", failure: "unknown" };
  return response.insight ? { kind: "ready", insight: response.insight, headline: response.headline } : { kind: "failed", failure: "error" };
}

export function failureOfError(error: unknown): InsightFailure {
  if (!isApiClientError(error)) return "error";
  switch (error.aiCode) {
    case "AI_QUOTA_EXCEEDED":
      return "quota";
    case "AI_KEY_INVALID":
    case "AI_KEY_NO_CREDIT":
    case "AI_MODEL_NOT_FOUND":
      return "key";
    default:
      return "error";
  }
}

const UNAFFECTED = "Lời khuyên bên dưới không bị ảnh hưởng.";
export const INSIGHT_FAILURE_TEXT: Record<InsightFailure, string> = {
  error: UNAFFECTED,
  quota: `Đã hết lượt nhận định hôm nay. ${UNAFFECTED}`,
  key: `Khoá AI của bạn cần kiểm tra. ${UNAFFECTED}`,
};

/** Phần lịch sử của dòng nguồn khi thu gọn. */
export const historyShort = (historyDays: number): string => (historyDays > 0 ? `đọc ${historyDays} ngày` : "số trong ngày");

const providerName = (provider: string): string =>
  Object.hasOwn(PROVIDER_NAMES, provider) ? PROVIDER_NAMES[provider as AiProvider] : provider;

/** Câu nguồn đầy đủ khi mở rộng. */
export function insightSource({ provider, historyDays, historyAllowed }: Pick<AdviceInsight, "provider" | "historyDays" | "historyAllowed">): string {
  return ` của ${providerName(provider)}, ${
    historyDays > 0 ? `có đọc ${historyDays} ngày lịch sử của bạn.` : historyAllowed ? "từ số trong ngày và vài ngày gần đây." : "chỉ từ số trong ngày."
  }`;
}
