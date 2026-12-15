import { describe, expect, it } from "vitest";
import { SAFETY_COPY, PRESCRIPTION_COPY } from "./safety-copy.js";

// Câu cố định của kê bài và lớp lọc an toàn: không tên thuốc, không liều, không chẩn đoán.
const FORBIDDEN = [/\bmg\b/i, /chẩn đoán/i, /liều/i, /bisoprolol|metoprolol|diltiazem|verapamil|ivabradine|insulin|metformin/i];

/** Mọi chuỗi tĩnh và mọi chuỗi do hàm dựng với đầu vào mẫu. */
function allStrings(): string[] {
  const out: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") out.push(v);
    else if (typeof v === "function") out.push(String((v as (...a: unknown[]) => unknown)("knee", "chạy bộ", "đạp xe")));
    else if (v !== null && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(SAFETY_COPY);
  walk(PRESCRIPTION_COPY);
  return out;
}

describe("safety-copy: quét chữ", () => {
  it("không chuỗi nào chứa tên thuốc, 'mg', 'liều' hay 'chẩn đoán'", () => {
    const strings = allStrings();
    expect(strings.length).toBeGreaterThan(10);
    for (const s of strings) for (const re of FORBIDDEN) expect(s, s).not.toMatch(re);
  });

  it.todo("câu bắt đầu bằng chữ hoa, không có khoảng trắng thừa hai đầu");
  it.todo("mỗi vùng chấn thương trong danh mục đều có tên tiếng Việt");
  it.todo("câu dưới 18 tuổi không nói về giảm cân");
});
