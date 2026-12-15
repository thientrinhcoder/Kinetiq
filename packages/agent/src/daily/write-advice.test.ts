import type { DayAdvice } from "@kinetiq/contracts";
import { describe, expect, it, vi } from "vitest";
import { FIXTURE_RECOMMENDATION, fixtureMorningAdvice } from "./advice.fixtures.js";
import { composeMorningAdvice, type AdviceWriterClient, type AdviceWriterReply } from "./write-advice.js";

const config = { apiKey: "khoá-thử", model: "claude-sonnet-5-5" };

/** Phản hồi giả của Claude: viết lại bản luật với `edit` áp lên từng phần. */
function reply(rules: DayAdvice, edit: (lines: string[], kind: string) => string[] = (l) => l): AdviceWriterReply {
  const output = {
    headline: rules.headline,
    sections: rules.sections.map((s) => ({ kind: s.kind, lines: edit(s.lines, s.kind), reasonText: s.reason.text })),
  };
  return { stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(output) }] };
}

const clientOf = (create: AdviceWriterClient["messages"]["create"]): AdviceWriterClient => ({ messages: { create } });

describe("composeMorningAdvice", () => {
  it("không có khoá: source rules, không gọi mạng", async () => {
    const rules = fixtureMorningAdvice();
    const result = await composeMorningAdvice(rules, FIXTURE_RECOMMENDATION.facts, null);
    expect(result).toEqual({ advice: rules, model: null, fallback: "no_api_key" });
  });

  it("bản mô hình giữ số: source llm, model ghi lại, chip số giữ nguyên", async () => {
    const rules = fixtureMorningAdvice();
    const create = vi.fn(async () => reply(rules, (lines) => lines.map((l) => `${l}, nhé`)));
    const result = await composeMorningAdvice(rules, FIXTURE_RECOMMENDATION.facts, { config, client: clientOf(create) });
    expect(result.fallback).toBeNull();
    expect(result.advice.source).toBe("llm");
    expect(result.model).toBe("claude-sonnet-5-5");
    expect(result.advice.sections.map((s) => s.reason.figures)).toEqual(rules.sections.map((s) => s.reason.figures));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: "claude-sonnet-5-5" }), { timeout: 30_000 });
  });

  it("bản mô hình thêm Strain 14 không có trong facts: loại, dùng bản luật", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => reply(rules, (lines, kind) => (kind === "training" ? ["Tập tới Strain 23", ...lines.slice(1)] : lines));
    const log = vi.fn();
    const result = await composeMorningAdvice(rules, FIXTURE_RECOMMENDATION.facts, { config, client: clientOf(create) }, log);
    expect(result).toMatchObject({ advice: rules, fallback: "unknown_number" });
    expect(log).toHaveBeenCalledWith("lời khuyên sáng dùng bản luật (unknown_number)");
  });

  it("Claude lỗi hoặc hết giờ: dùng bản luật, log không kèm nội dung", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => {
      throw Object.assign(new Error("Request timed out: Uống 2.025 ml"), { status: 408 });
    };
    const log = vi.fn();
    const result = await composeMorningAdvice(rules, FIXTURE_RECOMMENDATION.facts, { config, client: clientOf(create) }, log);
    expect(result.fallback).toBe("unavailable");
    expect(log.mock.calls[0]![0]).toBe("lời khuyên sáng dùng bản luật (unavailable, HTTP 408)");
  });

  it("chữ có calo: loại vì chữ cấm", async () => {
    const rules = fixtureMorningAdvice();
    const create = async () => reply(rules, (lines, kind) => (kind === "nutrition" ? ["Ăn ít calo hơn", ...lines.slice(1)] : lines));
    const result = await composeMorningAdvice(rules, FIXTURE_RECOMMENDATION.facts, { config, client: clientOf(create) });
    expect(result.fallback).toBe("forbidden_word");
  });

  it.todo("stop_reason refusal hoặc max_tokens: dùng bản luật với lý do refusal hoặc bad_output");
  it.todo("JSON hỏng hoặc thiếu phần, đổi thứ tự phần, phần có 5 dòng: dùng bản luật với lý do bad_output hoặc contract");
  it.todo("phần thói quen có từ nhân quả 'khiến': dùng bản luật");
  it.todo("khung khác morning: không gọi Claude");
});
