import { describe, expect, it } from "vitest";
import { DEFAULT_LAB_EXTRACT_MODEL, readLabExtractConfig } from "./lab-extract.config.js";

describe("readLabExtractConfig", () => {
  it("không đặt biến nào thì tắt khoá, dùng model mặc định và 10 lượt mỗi ngày", () => {
    expect(readLabExtractConfig({})).toEqual({ apiKey: null, model: DEFAULT_LAB_EXTRACT_MODEL, dailyLimit: 10 });
    expect(DEFAULT_LAB_EXTRACT_MODEL).toBe("claude-sonnet-5-5");
  });

  it("khoá chỉ có khoảng trắng coi như chưa đặt, API vẫn khởi động", () => {
    expect(readLabExtractConfig({ ANTHROPIC_API_KEY: "   " }).apiKey).toBeNull();
  });

  it("đọc khoá, model và giới hạn lượt từ môi trường", () => {
    const config = readLabExtractConfig({
      ANTHROPIC_API_KEY: " khoa-thu-nghiem ",
      LAB_EXTRACT_MODEL: "claude-opus-5-5",
      LAB_EXTRACT_DAILY_LIMIT: "3",
    });
    expect(config).toEqual({ apiKey: "khoa-thu-nghiem", model: "claude-opus-5-5", dailyLimit: 3 });
  });

  it("biên: 1 và 10 lượt được nhận", () => {
    expect(readLabExtractConfig({ LAB_EXTRACT_DAILY_LIMIT: "1" }).dailyLimit).toBe(1);
    expect(readLabExtractConfig({ LAB_EXTRACT_DAILY_LIMIT: "10" }).dailyLimit).toBe(10);
  });

  it.each(["0", "11", "-2", "2,5", "mười", "1e1"])("giới hạn lượt %s sai thì ném lỗi để dừng khởi động", (raw) => {
    expect(() => readLabExtractConfig({ LAB_EXTRACT_DAILY_LIMIT: raw })).toThrow(/LAB_EXTRACT_DAILY_LIMIT/);
  });

  it("lỗi không in khoá", () => {
    try {
      readLabExtractConfig({ ANTHROPIC_API_KEY: "khoa-bi-mat-123456", LAB_EXTRACT_DAILY_LIMIT: "99" });
    } catch (error) {
      expect(String(error)).not.toContain("khoa-bi-mat-123456");
    }
  });
});
