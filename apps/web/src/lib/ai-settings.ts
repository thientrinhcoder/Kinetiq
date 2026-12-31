import { AI_CONSENT_VERSION, type AiProvider, type AiSettings } from "@kinetiq/contracts";

/** Tên hãng dùng trong câu chữ. */
export const PROVIDER_NAMES: Record<AiProvider, string> = {
  anthropic: "Anthropic",
  openai: "OpenAI",
  google: "Google",
  openrouter: "OpenRouter",
};

/** AI đang bật: đã đồng ý đúng bản thông báo hiện hành. */
export const isAiOn = ({ consent }: Pick<AiSettings, "consent">): boolean =>
  consent.processing && consent.version === AI_CONSENT_VERSION;
