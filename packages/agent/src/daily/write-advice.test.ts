import type { DayAdvice } from "@kinetiq/contracts";
import { describe, expect, it, vi } from "vitest";
import { fixtureMorningAdvice } from "./advice.fixtures.js";
import { composeMorningAdvice, type AdviceWriterClient, type AdviceWriterReply } from "./write-advice.js";

const config = { apiKey: "khoá-thử", model: "claude-sonnet-5-5" };

/** Phản hồi giả của Claude: viết lại câu lý do của bản luật với `edit` áp lên từng phần. */
function reply(rules: DayAdvice, edit: (reason: string, kind: string) => string = (r) => r, extra: object = {}): AdviceWriterReply {
  const output = {
    headline: rules.headline,
    sections: rules.sections.map((s) => ({ kind: s.kind, reasonText: edit(s.reason.text, s.kind), ...extra })),
  };
  return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(output) }] };
}

const clientOf = (create: AdviceWriterClient["messages"]["create"]): AdviceWriterClient => ({ messages: { create } });

describe("composeMorningAdvice", () => {
  it("không có khoá: source rules, không gọi mạng", async () => {
    const rules = fixtureMorningAdvice();
    const result = await composeMorningAdvice(rules, null);
    expect(result).toEqual({ advice: rules, model: null, fallback: "no_api_key" });
  });

  it("bản mô hình giữ số: source llm, model ghi lại, chip số và dòng giữ nguyên bản luật", async () => {
    const rules = fixtureMorningAdvice();
    const create = vi.fn(async () => reply(rules, (r) => `${r.replace(/\.$/, "")}, nhé.`));
    const result = await composeMorningAdvice(rules, { config, client: clientOf(create) });
    expect(result.fallback).toBeNull();
    expect(result.advice.source).toBe("llm");
    expect(result.model).toBe("claude-sonnet-5-5");
    expect(result.advice.sections.map((s) => s.reason.figures)).toEqual(rules.sections.map((s) => s.reason.figures));
    expect(result.advice.sections.map((s) => s.lines)).toEqual(rules.sections.map((s) => s.lines));
    expect(result.advice.sections[0]!.reason.text).toMatch(/nhé\.$/);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: "claude-sonnet-5-5" }), { timeout: 30_000 });
  });

  it("bản mô hình thêm Strain 14 không có trong facts: loại, dùng bản luật", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => reply(rules, (r, kind) => (kind === "training" ? "Tập tới Strain 23 hôm nay." : r));
    const log = vi.fn();
    const result = await composeMorningAdvice(rules, { config, client: clientOf(create) }, log);
    expect(result).toMatchObject({ advice: rules, fallback: "unknown_number" });
    expect(log).toHaveBeenCalledWith("lời khuyên sáng dùng bản luật (unknown_number)");
  });

  it("Claude lỗi hoặc hết giờ: dùng bản luật, log không kèm nội dung", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => {
      throw Object.assign(new Error("Request timed out: Uống 2.025 ml"), { status: 408 });
    };
    const log = vi.fn();
    const result = await composeMorningAdvice(rules, { config, client: clientOf(create) }, log);
    expect(result.fallback).toBe("unavailable");
    expect(log.mock.calls[0]![0]).toBe("lời khuyên sáng dùng bản luật (unavailable, HTTP 408)");
  });

  it("chữ có calo: loại vì chữ cấm", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => reply(rules, (r, kind) => (kind === "nutrition" ? "Ăn ít calo hơn." : r));
    const result = await composeMorningAdvice(rules, { config, client: clientOf(create) });
    expect(result.fallback).toBe("forbidden_word");
  });

  it.todo("mô hình trả thêm lines khác bản luật (bỏ dòng an toàn, đổi môn): lines bị bỏ qua, lời khuyên cuối giữ nguyên dòng bản luật");
  it.todo("câu lý do chèn Chạy bộ vùng 5 khi bản luật kê đạp xe vùng 3: dùng bản luật với lý do changed_activity hoặc unknown_number");
  it.todo("headline nêu môn không có trong bản luật: dùng bản luật với lý do changed_activity");
  it.todo("stop_reason refusal hoặc max_tokens: dùng bản luật với lý do refusal hoặc bad_output");
  it.todo("JSON hỏng hoặc thiếu phần, đổi thứ tự phần, phần có 5 dòng: dùng bản luật với lý do bad_output hoặc contract");
  it.todo("phần thói quen có từ nhân quả 'khiến': dùng bản luật");
  it.todo("khung khác morning: không gọi Claude");
});
