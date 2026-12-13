import { describe, expect, it, vi } from "vitest";
import {
  LAB_EXTRACT_FALLBACK_BETA,
  LAB_EXTRACT_SYSTEM_PROMPT,
  LAB_EXTRACT_TIMEOUT_MS,
  LabExtractClaudeReader,
  LabExtractReadError,
  normalizeExtractedItem,
  normalizeExtraction,
  type ClaudeClient,
} from "./lab-extract-claude.reader.js";
import type { LabExtractConfig } from "./lab-extract.config.js";

const config: LabExtractConfig = { apiKey: "khoa-gia", model: "claude-sonnet-5-5", dailyLimit: 10 };

function reply(output: unknown, stop_reason = "end_turn") {
  return { stop_reason, content: [{ type: "thinking" }, { type: "text", text: JSON.stringify(output) }] };
}

function readerWith(create: ClaudeClient["beta"]["messages"]["create"]) {
  return new LabExtractClaudeReader({ beta: { messages: { create } } }, config);
}

const HBA1C = {
  analyte: "hba1c",
  name: null,
  value: 6.1,
  unit: "%",
  refLow: null,
  refHigh: 5.7,
  refText: "< 5,7",
  rawText: "HbA1c 6,1 % < 5,7",
  confidence: "high",
};

describe("LabExtractClaudeReader.read", () => {
  it("gửi ảnh dạng base64, xin JSON theo lược đồ, bật model dự phòng, dùng model và hết giờ 30 giây từ cấu hình", async () => {
    const create = vi.fn().mockResolvedValue(reply({ measuredOn: "2026-12-05", labName: "Bệnh viện Đa khoa Hà Đông", items: [HBA1C] }));
    const result = await readerWith(create).read(Buffer.from("anh-phieu"), "image/jpeg");

    expect(result).toEqual({ measuredOn: "2026-12-05", labName: "Bệnh viện Đa khoa Hà Đông", items: [HBA1C] });
    const [params, options] = create.mock.calls[0] as [Record<string, unknown>, { timeout: number }];
    expect(options.timeout).toBe(LAB_EXTRACT_TIMEOUT_MS);
    expect(LAB_EXTRACT_TIMEOUT_MS).toBe(30_000);
    expect(params.model).toBe("claude-sonnet-5-5");
    expect(params.system).toBe(LAB_EXTRACT_SYSTEM_PROMPT);
    // Model này trả 400 khi ép gọi công cụ: không được gửi tool_choice hay tools.
    expect(params.tool_choice).toBeUndefined();
    expect(params.tools).toBeUndefined();
    expect(params.betas).toEqual([LAB_EXTRACT_FALLBACK_BETA]);
    expect(params.fallbacks).toBe("default");
    expect(params.output_config).toMatchObject({ effort: "medium", format: { type: "json_schema" } });
    const content = (params.messages as Array<{ content: Array<Record<string, unknown>> }>)[0]?.content;
    expect(content?.[0]).toEqual({
      type: "image",
      source: { type: "base64", media_type: "image/jpeg", data: Buffer.from("anh-phieu").toString("base64") },
    });
  });

  it("gửi PDF dưới dạng khối document", async () => {
    const create = vi.fn().mockResolvedValue(reply({ measuredOn: null, labName: null, items: [] }));
    await readerWith(create).read(Buffer.from("%PDF-1.4"), "application/pdf");
    const [params] = create.mock.calls[0] as [{ messages: Array<{ content: Array<{ type: string; source: { media_type: string } }> }> }];
    expect(params.messages[0]?.content[0]).toMatchObject({ type: "document", source: { type: "base64", media_type: "application/pdf" } });
  });

  it("lược đồ đầu ra liệt kê đủ 13 mã chỉ số, cấm thuộc tính lạ và không có $schema", async () => {
    const create = vi.fn().mockResolvedValue(reply({ measuredOn: null, labName: null, items: [] }));
    await readerWith(create).read(Buffer.from("x"), "image/png");
    const [params] = create.mock.calls[0] as [{ output_config: { format: { schema: Record<string, unknown> } } }];
    const schema = JSON.stringify(params.output_config.format.schema);
    expect(schema).not.toContain("$schema");
    expect(params.output_config.format.schema.additionalProperties).toBe(false);
    for (const code of ["glucose_fasting", "hba1c", "ldl_c", "bp_systolic", "creatinine", "ast", "other"]) {
      expect(schema).toContain(`"${code}"`);
    }
  });

  it("lời nhắc cấm đoán số, yêu cầu dấu phẩy thập phân Việt Nam và nêu mọi mã trong danh mục", () => {
    expect(LAB_EXTRACT_SYSTEM_PROMPT).toContain("không đoán số");
    expect(LAB_EXTRACT_SYSTEM_PROMPT).toContain('confidence "low" và value null');
    expect(LAB_EXTRACT_SYSTEM_PROMPT).toContain("dấu phẩy làm dấu thập phân");
    for (const code of ["glucose_fasting", "cholesterol_total", "triglycerides", "uric_acid", "alt", "other"]) {
      expect(LAB_EXTRACT_SYSTEM_PROMPT).toContain(code);
    }
  });

  it("biên: phản hồi không phải JSON, bị cắt ở max_tokens hoặc không phải { items } thì bad_output", async () => {
    await expect(readerWith(vi.fn().mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "xin lỗi" }] })).read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "bad_output" });
    await expect(readerWith(vi.fn().mockResolvedValue(reply({ measuredOn: null, labName: null, items: [] }, "max_tokens"))).read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "bad_output" });
    await expect(readerWith(vi.fn().mockResolvedValue(reply({ items: "không phải mảng" }))).read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "bad_output" });
  });

  it("lỗi: cả model chính và model dự phòng đều từ chối thì unreadable", async () => {
    await expect(readerWith(vi.fn().mockResolvedValue({ stop_reason: "refusal", content: [] })).read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "unreadable" });
  });

  it.each([
    [undefined, "unavailable"],
    [401, "unavailable"],
    [429, "unavailable"],
    [500, "unavailable"],
    [529, "unavailable"],
    [400, "unreadable"],
    [413, "unreadable"],
  ])("lỗi: Claude lỗi mã %s thì %s", async (status, kind) => {
    const error = Object.assign(new Error("HbA1c 6,1 của Nguyễn Minh Anh"), status === undefined ? {} : { status });
    const reader = readerWith(vi.fn().mockRejectedValue(error));
    const failure = await reader.read(Buffer.from("x"), "image/png").catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(LabExtractReadError);
    expect(failure).toMatchObject({ kind, upstreamStatus: status });
    // Không mang theo thông điệp hay nguyên nhân của SDK vì có thể chứa nội dung phiếu.
    expect(String((failure as Error).message)).not.toContain("6,1");
    expect((failure as Error).cause).toBeUndefined();
  });

  it("lỗi: hết giờ chờ (không có mã trạng thái) là unavailable", async () => {
    const timeout = Object.assign(new Error("Request timed out."), { name: "APIConnectionTimeoutError" });
    await expect(readerWith(vi.fn().mockRejectedValue(timeout)).read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("không có client (thiếu khoá) thì enabled là false và read báo unavailable", async () => {
    const reader = new LabExtractClaudeReader(null, { ...config, apiKey: null });
    expect(reader.enabled).toBe(false);
    await expect(reader.read(Buffer.from("x"), "image/png")).rejects.toMatchObject({ kind: "unavailable" });
  });
});

describe("normalizeExtractedItem", () => {
  it("giữ nguyên dòng hợp lệ có độ tin cậy cao", () => {
    expect(normalizeExtractedItem(HBA1C)).toEqual(HBA1C);
  });

  it("dòng low thì value là null dù Claude có trả số", () => {
    expect(normalizeExtractedItem({ ...HBA1C, confidence: "low" })).toMatchObject({ value: null, confidence: "low", rawText: HBA1C.rawText });
  });

  it("value null thì confidence thành low", () => {
    expect(normalizeExtractedItem({ ...HBA1C, value: null })).toMatchObject({ value: null, confidence: "low" });
  });

  it("chuẩn hoá đơn vị về ký hiệu danh mục: mg/dl thành mg/dL, umol/l và chữ mu Hy Lạp thành µmol/L", () => {
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "glucose_fasting", value: 104, unit: "mg/dl" })).toMatchObject({ unit: "mg/dL", value: 104, confidence: "high" });
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "creatinine", value: 88, unit: "umol/l" })).toMatchObject({ unit: "µmol/L" });
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "uric_acid", value: 360, unit: "μmol/L" })).toMatchObject({ unit: "µmol/L", value: 360 });
  });

  it("đơn vị lạ với chỉ số trong danh mục (g/L cho glucose) thì bỏ số, giữ rawText, để người dùng nhập tay", () => {
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "glucose_fasting", value: 1.04, unit: "g/L", rawText: "Glucose 1,04 g/L" })).toMatchObject({
      value: null,
      unit: null,
      confidence: "low",
      rawText: "Glucose 1,04 g/L",
    });
  });

  it("phiếu không in đơn vị thì giữ số và unit null (màn soát bắt chọn đơn vị)", () => {
    expect(normalizeExtractedItem({ ...HBA1C, unit: null })).toMatchObject({ value: 6.1, unit: null, confidence: "high" });
  });

  it("chỉ số ngoài danh mục: analyte lạ thành other và dòng cần soát, tên lấy từ name", () => {
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "vitamin_d", name: "Vitamin D", value: 31, unit: "ng/mL" })).toMatchObject({
      analyte: "other",
      name: "Vitamin D",
      value: null,
      confidence: "low",
    });
  });

  it("other đúng mã có tên, đơn vị tự do và độ tin cậy cao được giữ", () => {
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "other", name: "Vitamin D", value: 31, unit: "ng/mL" })).toMatchObject({
      analyte: "other",
      name: "Vitamin D",
      value: 31,
      unit: "ng/mL",
      confidence: "high",
    });
  });

  it("other thiếu tên thì mượn rawText làm tên và thành dòng cần soát; không có cả hai thì bỏ dòng", () => {
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "other", name: null, rawText: "Ferritin 120 ng/mL" })).toMatchObject({ name: "Ferritin 120 ng/mL", value: null, confidence: "low" });
    expect(normalizeExtractedItem({ ...HBA1C, analyte: "other", name: null, rawText: "" })).toBeNull();
  });

  it("chỉ số trong danh mục luôn có name null", () => {
    expect(normalizeExtractedItem({ ...HBA1C, name: "HbA1c do Claude tự đặt" })?.name).toBeNull();
  });

  it("giá trị không phải số hữu hạn (chuỗi \"6,1\", NaN, Infinity) thành null", () => {
    expect(normalizeExtractedItem({ ...HBA1C, value: "6,1" })).toMatchObject({ value: null, confidence: "low" });
    expect(normalizeExtractedItem({ ...HBA1C, value: Number.POSITIVE_INFINITY })).toMatchObject({ value: null });
  });

  it("khoảng tham chiếu ngược (cận dưới lớn hơn cận trên) bị bỏ, refText nguyên văn còn", () => {
    expect(normalizeExtractedItem({ ...HBA1C, refLow: 6.4, refHigh: 3.9, refText: "6,4 - 3,9" })).toMatchObject({ refLow: null, refHigh: null, refText: "6,4 - 3,9" });
  });

  it("cắt rawText quá 300 ký tự và refText quá 100 ký tự để khớp hợp đồng", () => {
    const item = normalizeExtractedItem({ ...HBA1C, rawText: "a".repeat(500), refText: "b".repeat(500) });
    expect(item?.rawText).toHaveLength(300);
    expect(item?.refText).toHaveLength(100);
  });

  it.each([null, undefined, "chuỗi", 42, []])("phần tử %j không phải đối tượng thì bỏ", (raw) => {
    expect(normalizeExtractedItem(raw)).toBeNull();
  });
});

describe("normalizeExtraction", () => {
  it("ngày không đúng dạng hoặc không có thật thì measuredOn null; tên nơi khám rỗng thì null", () => {
    expect(normalizeExtraction({ measuredOn: "05/12/2026", labName: "  ", items: [] })).toEqual({ measuredOn: null, labName: null, items: [] });
    expect(normalizeExtraction({ measuredOn: "2026-02-31", labName: null, items: [] })?.measuredOn).toBeNull();
  });

  it("bỏ dòng hỏng, giữ dòng tốt, và cắt ở 40 dòng", () => {
    const many = Array.from({ length: 45 }, () => HBA1C);
    expect(normalizeExtraction({ measuredOn: "2026-12-05", labName: null, items: [HBA1C, 7, null] })?.items).toHaveLength(1);
    expect(normalizeExtraction({ measuredOn: null, labName: null, items: many })?.items).toHaveLength(40);
  });

  it("không phải đối tượng hoặc thiếu items thì null", () => {
    expect(normalizeExtraction(undefined)).toBeNull();
    expect(normalizeExtraction("x")).toBeNull();
    expect(normalizeExtraction({ labName: null })).toBeNull();
  });
});
