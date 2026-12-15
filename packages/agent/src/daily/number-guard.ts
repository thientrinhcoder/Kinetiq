// Bộ kiểm số (Spec §10, §10.8): mọi số trong chữ do mô hình viết phải có trong `figures`, `facts`, đầu vào hoặc câu cố
// định của bản luật. Chữ có số lạ thì loại cả bản mô hình và dùng bản luật. Đọc được số kiểu Việt Nam: `7g12p` (432
// phút), `22:30` (giờ), `12,4` (thập phân), `8.432` (nghìn), `1–2`, `58 → 49`, `93%`.
import type { AdviceFigure, DayAdvice } from "@kinetiq/contracts";

/**
 * Một số tìm thấy trong chữ. `value` của giờ `HH:mm` là số phút từ 00:00, của `7g12p` là tổng số phút, để so được với
 * `figures` (giờ nên đi ngủ, thời gian ngủ lưu theo phút).
 */
export interface FoundNumber {
  raw: string;
  value: number;
}

// Thứ tự nhánh quan trọng: giờ và thời lượng trước, rồi số có dấu chấm nghìn, thập phân phẩy, thập phân chấm, số nguyên.
const NUMBER = /(\d{1,2}):(\d{2})(?!\d)|(\d+)g(\d{2})p|\d{1,3}(?:\.\d{3})+(?![\d.,])|\d+,\d+|\d+\.\d+|\d+/g;
// Tên riêng có chữ số không phải số đo.
const NAMED_DIGITS = /\b(SpO2|CR10|O2)\b/gi;

/** Mọi số trong `text`, theo thứ tự xuất hiện. Dấu âm (`−9`) bỏ qua: so theo độ lớn. */
export function extractNumbers(text: string): FoundNumber[] {
  const cleaned = text.normalize("NFC").replace(NAMED_DIGITS, " ");
  const found: FoundNumber[] = [];
  for (const m of cleaned.matchAll(NUMBER)) {
    const raw = m[0];
    let value: number;
    if (m[1] !== undefined && m[2] !== undefined) value = Number(m[1]) * 60 + Number(m[2]);
    else if (m[3] !== undefined && m[4] !== undefined) value = Number(m[3]) * 60 + Number(m[4]);
    else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) value = Number(raw.replace(/\./g, ""));
    else value = Number(raw.replace(",", "."));
    if (Number.isFinite(value)) found.push({ raw, value });
  }
  return found;
}

const key = (v: number): string => (Math.round(Math.abs(v) * 10) / 10).toString();

/** Tập số được phép, so theo một chữ số thập phân; số thực được phép cả bản làm tròn hiển thị. */
export class AllowedNumbers {
  private readonly keys = new Set<string>();

  add(value: number): this {
    if (!Number.isFinite(value)) return this;
    this.keys.add(key(value));
    this.keys.add(key(Math.round(value)));
    return this;
  }

  /** Số và mọi số đọc được trong chuỗi. */
  addText(text: string): this {
    for (const n of extractNumbers(text)) this.add(n.value);
    return this;
  }

  /** Duyệt sâu một đối tượng JSON (`facts`): lấy số và số trong chuỗi. */
  addDeep(value: unknown, depth = 0): this {
    if (depth > 8 || value === null || value === undefined) return this;
    if (typeof value === "number") return this.add(value);
    if (typeof value === "string") return this.addText(value);
    if (Array.isArray(value)) for (const v of value) this.addDeep(v, depth + 1);
    else if (typeof value === "object") for (const v of Object.values(value)) this.addDeep(v, depth + 1);
    return this;
  }

  /** Số của một chip: giá trị, số trong nhãn và chữ hiển thị; phút từ một giờ trở lên thêm phần giờ, phần phút. */
  addFigure(f: AdviceFigure): this {
    this.add(f.value).addText(f.label).addText(f.display);
    if (f.unit === "min" && f.value >= 60) this.add(Math.floor(f.value / 60)).add(Math.round(f.value) % 60);
    return this;
  }

  has(value: number): boolean {
    return this.keys.has(key(value));
  }
}

/** Mọi chữ hiển thị của một `DayAdvice`: headline, dòng, lý do, ghi chú an toàn, nhãn kê bài. */
export function adviceTexts(advice: DayAdvice): string[] {
  return [
    advice.headline,
    ...advice.safety.map((s) => s.note),
    ...(advice.prescription ? [advice.prescription.label] : []),
    ...advice.sections.flatMap((s) => [s.title, ...s.lines, s.reason.text]),
  ];
}

/** Mọi chip số của một `DayAdvice` (các phần và tổng kết). */
export function adviceFigures(advice: DayAdvice): AdviceFigure[] {
  return [...advice.sections.flatMap((s) => s.reason.figures), ...(advice.summary?.figures ?? [])];
}

/**
 * Số được phép cho chữ của một ngày: chip, kê bài, cảnh báo, tổng kết và chữ của bản luật, `facts` và ngày của lời
 * khuyên (tin nhắn có ghi ngày).
 */
export function allowedNumbersOf(rules: DayAdvice, facts: unknown): AllowedNumbers {
  const allowed = new AllowedNumbers();
  for (const f of adviceFigures(rules)) allowed.addFigure(f);
  for (const t of adviceTexts(rules)) allowed.addText(t);
  allowed.addDeep(rules.prescription).addDeep(rules.alerts).addDeep(facts);
  if (rules.summary) allowed.addDeep({ ...rules.summary, figures: [] });
  for (const part of rules.date.split("-")) allowed.add(Number(part));
  return allowed;
}

/** Số trong `texts` không có trong `allowed`; rỗng là đạt. */
export function unknownNumbers(texts: readonly string[], allowed: AllowedNumbers): FoundNumber[] {
  return texts.flatMap((t) => extractNumbers(t)).filter((n) => !allowed.has(n.value));
}

/**
 * Bản mô hình đạt bộ kiểm số khi mọi số trong chữ của nó có trong bản luật hoặc `facts`. Trả số lạ để log đếm (không
 * log chữ).
 */
export function checkAdviceNumbers(candidate: DayAdvice, rules: DayAdvice, facts: unknown): { ok: boolean; unknown: FoundNumber[] } {
  const unknown = unknownNumbers(adviceTexts(candidate), allowedNumbersOf(rules, facts));
  return { ok: unknown.length === 0, unknown };
}
