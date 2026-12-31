// Danh mục nhà cung cấp và mô hình gợi ý, cùng khoá mặc định của máy chủ đọc từ env.
import { AI_PROVIDERS, type AiProvider, type AiProviderOption } from "@kinetiq/contracts";
import type { AiCredentials } from "./types.js";

export const AI_PROVIDER_OPTIONS: readonly AiProviderOption[] = [
  {
    id: "anthropic",
    label: "Claude (Anthropic)",
    defaultModel: "claude-sonnet-5-6",
    models: [
      { id: "claude-sonnet-5-6", label: "Claude Sonnet 5.6, cân bằng" },
      { id: "claude-opus-5-6", label: "Claude Opus 5.6, phân tích sâu" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5, rẻ nhất" },
    ],
    keyUrl: "https://platform.claude.com/settings/keys",
  },
  {
    id: "openai",
    label: "ChatGPT (OpenAI)",
    defaultModel: "gpt-6.2-sol",
    models: [
      { id: "gpt-6.2-sol", label: "GPT-6.2 Sol, cân bằng" },
      { id: "gpt-6.1-terra", label: "GPT-6.1 Terra, tiết kiệm" },
      { id: "gpt-6-luna", label: "GPT-6 Luna, rẻ nhất" },
    ],
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    id: "google",
    label: "Gemini (Google)",
    defaultModel: "gemini-3.8-flash",
    models: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash, cân bằng" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite, rẻ nhất" },
    ],
    keyUrl: "https://aistudio.google.com/apikey",
  },
  {
    id: "openrouter",
    label: "OpenRouter (mô hình khác)",
    defaultModel: "anthropic/claude-sonnet-5.6",
    models: [{ id: "anthropic/claude-sonnet-5.6", label: "Claude Sonnet 5.6 qua OpenRouter" }],
    keyUrl: "https://openrouter.ai/keys",
  },
];

export function aiProviderOption(provider: AiProvider): AiProviderOption {
  return AI_PROVIDER_OPTIONS.find((o) => o.id === provider)!;
}

const KEY_ENV: Record<AiProvider, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
  google: "GEMINI_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

/**
 * Khoá mặc định của máy chủ: `AI_DEFAULT_PROVIDER` nếu có khoá, không thì hãng đầu tiên có khoá theo thứ tự danh mục.
 * `AI_DEFAULT_MODEL` bỏ trống là mô hình mặc định của hãng. Không có khoá nào thì `null`.
 */
export function readDefaultAiCredentials(env: NodeJS.ProcessEnv = process.env): AiCredentials | null {
  const wanted = env.AI_DEFAULT_PROVIDER?.trim();
  if (wanted && !(AI_PROVIDERS as readonly string[]).includes(wanted)) {
    throw new Error(`AI_DEFAULT_PROVIDER phải là một trong: ${AI_PROVIDERS.join(", ")}`);
  }
  const order = wanted ? [wanted as AiProvider] : AI_PROVIDERS;
  for (const provider of order) {
    const apiKey = env[KEY_ENV[provider]]?.trim();
    if (!apiKey) continue;
    return { provider, apiKey, model: env.AI_DEFAULT_MODEL?.trim() || aiProviderOption(provider).defaultModel, source: "default" };
  }
  return null;
}
