import type { AiProvider } from "@kinetiq/contracts";
import { createAnthropicClient } from "./anthropic.js";
import { createGoogleClient } from "./google.js";
import { createOpenAiClient } from "./openai.js";
import { createOpenRouterClient } from "./openrouter.js";
import type { AiClient, AiCredentials } from "./types.js";

export interface CreateAiClientOptions {
  /** Nơi đọc `AI_TEST_BASE_URL_*` và `NODE_ENV`; mặc định `process.env`. */
  env?: NodeJS.ProcessEnv;
}

const ADAPTERS: Record<AiProvider, (credentials: AiCredentials, env?: NodeJS.ProcessEnv) => AiClient> = {
  anthropic: createAnthropicClient,
  openai: createOpenAiClient,
  google: createGoogleClient,
  openrouter: createOpenRouterClient,
};

/** Dựng client của đúng hãng từ khoá và mô hình. */
export function createAiClient(credentials: AiCredentials, options: CreateAiClientOptions = {}): AiClient {
  return ADAPTERS[credentials.provider](credentials, options.env);
}
