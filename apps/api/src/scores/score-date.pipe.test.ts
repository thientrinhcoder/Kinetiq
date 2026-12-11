import { describe, it } from "vitest";

describe("ScoreDatePipe", () => {
  it.todo("'2026-12-01' trả nguyên '2026-12-01'");
  it.todo("lỗi: '2026-02-30', '2026-13-01', '2026-12-1', '' và undefined ném ApiException 400 VALIDATION_FAILED, details path 'date' với câu tiếng Việt");
});
