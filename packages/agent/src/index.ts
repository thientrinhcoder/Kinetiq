// Trợ lý của Kinetiq: viết lời cho lời khuyên buổi sáng, tổng kết tuần và chữ tin nhắn Telegram từ số do công thức
// tính (`@kinetiq/scoring`, Spec §10). Mô hình chỉ viết lại headline và câu lý do; mọi số phải có trong bản luật,
// đúng dấu và đơn vị, bản có số lạ bị loại và dùng bản luật. Claude API là tuỳ chọn: thiếu `ANTHROPIC_API_KEY` thì mọi chữ dựng bằng luật.
//   src/daily/     lời khuyên buổi sáng và bộ kiểm số
//   src/weekly/    tổng kết tuần
//   src/messages/  chữ tin Telegram dựng từ cùng bản đã lưu

/** Model viết lời khuyên khi `ADVICE_MODEL` trống. */
export const DEFAULT_ADVICE_MODEL = "claude-sonnet-5-5";

export interface AdviceWriterConfig {
  apiKey: string;
  model: string;
}

/**
 * Đọc `ANTHROPIC_API_KEY` và `ADVICE_MODEL`. Khoá trống là hợp lệ: trả `null` để nơi gọi dùng bản luật
 * (`source = 'rules'`). Không bao giờ ghi khoá ra log.
 */
export function readAdviceWriterConfig(env: NodeJS.ProcessEnv = process.env): AdviceWriterConfig | null {
  const apiKey = env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) return null;
  return { apiKey, model: env.ADVICE_MODEL?.trim() || DEFAULT_ADVICE_MODEL };
}

export * from "./daily/number-guard.js";
export * from "./daily/write-advice.js";
export * from "./messages/morning-message.js";
export * from "./weekly/build-weekly-summary.js";
export * from "./messages/weekly-message.js";
