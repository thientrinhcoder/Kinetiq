import { describe, it } from "vitest";

describe("parseScoreKindSlug", () => {
  it.todo("'hoi-phuc' → recovery, 'giac-ngu' → sleep, 'strain' → strain");
  it.todo("ca lỗi: 'recovery', 'sleep', 'Hoi-Phuc', chuỗi rỗng → null");
});

describe("parseScoreDate", () => {
  it.todo("'2026-12-01' hợp lệ, trả nguyên chuỗi");
  it.todo("ca biên: '2028-02-29' (năm nhuận) hợp lệ; '2026-02-29', '2026-02-30', '2026-04-31' không hợp lệ");
  it.todo("ca lỗi: '01-12-2026', '2026-12-1', '2026-13-01', '2026-12-01T00:00', chuỗi rỗng → null");
});

describe("scoreExplainHref", () => {
  it.todo("('2026-12-01', 'recovery') → '/diem/2026-12-01/hoi-phuc'; sleep → '/giac-ngu'; strain → '/strain'");
});
