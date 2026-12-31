import { describe, expect, it } from "vitest";
import { callProvider, jsonResult } from "./shared.js";
import { AiProviderError } from "./types.js";

const usage = { inputTokens: 900, outputTokens: 120 };
const caught = (run: () => unknown): unknown => {
  try {
    return run();
  } catch (error) {
    return error;
  }
};

describe("lỗi của bộ nối mang theo token đã dùng", () => {
  it.each([
    ["bị từ chối", "refusal", "{}", "AI_REFUSED"],
    ["bị cụt", "max_tokens", "{", "AI_UNAVAILABLE"],
    ["JSON hỏng", "end", "không phải JSON", "AI_UNAVAILABLE"],
  ] as const)("%s", (_, stop, text, code) => {
    const error = caught(() => jsonResult(text, stop, usage));
    expect(error).toBeInstanceOf(AiProviderError);
    expect(error).toMatchObject({ code, usage, outputSpent: true });
  });

  it("quá hạn khi hãng đang chạy: coi như đã tốn; hãng trả lỗi ngay: chưa tốn", async () => {
    const classify = () => "AI_UNAVAILABLE" as const;
    const hang = (signal: AbortSignal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
    await expect(callProvider({ timeoutMs: 5, classify }, hang)).rejects.toMatchObject({ code: "AI_UNAVAILABLE", outputSpent: true });
    await expect(callProvider({ timeoutMs: 1000, classify }, () => Promise.reject({ status: 503 }))).rejects.toMatchObject({ status: 503, outputSpent: false });
  });
});
