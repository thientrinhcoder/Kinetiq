// Bộ kiểm số (Spec §10, §10.8): mọi số trong chữ do mô hình viết phải có trong bản luật, đúng dấu và đúng đơn vị đi
// kèm. Chữ có số lạ thì loại cả bản mô hình và dùng bản luật. Đọc được số kiểu Việt Nam: `7g12p` (432 phút), `22:30`
// (giờ), `12,4` (thập phân), `8.432` (nghìn), `1–2`, `58 → 49`, `93%`, `−9 ms`; chữ số toàn chiều rộng (`２５`, chuẩn
// hoá NFKC) và số viết bằng chữ tiếng Việt thông dụng (`bảy giờ`, `hai mươi lăm`). Chữ số của hệ chữ khác coi là số lạ.
import type { AdviceFigure, DayAdvice } from "@kinetiq/contracts";

/**
 * Một số tìm thấy trong chữ. `value` có dấu; giờ `HH:mm` là số phút từ 00:00, `7g12p` là tổng số phút, để so được với
 * `figures`. `unit` là đơn vị đi kèm (`%`, `ms`, `phút`, `vùng`…), `null` khi không có.
 */
export interface FoundNumber {
  raw: string;
  value: number;
  unit: string | null;
}

// Thứ tự nhánh quan trọng: giờ và thời lượng trước, rồi số có dấu chấm nghìn, thập phân phẩy, thập phân chấm, số nguyên.
const NUMBER = /(\d{1,2}):(\d{2})(?!\d)|(\d+)g(\d{2})p|\d{1,3}(?:\.\d{3})+(?![\d.,])|\d+,\d+|\d+\.\d+|\d+/g;
// Tên riêng có chữ số không phải số đo.
const NAMED_DIGITS = /\b(SpO2|CR10|O2)\b/gi;
/** Đơn vị đứng sau số; nhánh dài đặt trước để `nhịp/phút` không bị đọc thành `nhịp`. */
const SUFFIX_UNIT = /^\s*(nhịp\/phút|%|ms|bpm|ml|kg|km|phút|giờ|ngày|đêm|lần|bước|điểm|buổi|tuần|\/10)(?![\p{L}\d])/iu;
/** Đơn vị đứng trước số: `vùng 4`, `Strain 12,4`. */
const PREFIX_UNIT = /(vùng|strain)\s*$/iu;
const RANGE_GAP = /^\s*[–-]\s*$/u;
const MINUS = /[−-]$/u;
/** Chữ số thập phân Unicode ngoài 0–9 còn lại sau NFKC (ví dụ chữ số Ả Rập): không đọc được thì coi là số lạ. */
const FOREIGN_DIGIT = /(?![0-9])\p{Nd}+/gu;

/** Số đếm viết bằng chữ; `tư`, `lăm`, `mốt` chỉ là số khi đứng sau một chữ số khác (`hai mươi tư`). */
const WORD_DIGITS: Record<string, number> = {
  một: 1,
  hai: 2,
  ba: 3,
  bốn: 4,
  năm: 5,
  sáu: 6,
  bảy: 7,
  bẩy: 7,
  tám: 8,
  chín: 9,
};
const WORD_TAIL_DIGITS: Record<string, number> = { tư: 4, lăm: 5, mốt: 1 };
const WORD_FILLERS = new Set(["linh", "lẻ"]);
const WORD_STARTERS = new Set([...Object.keys(WORD_DIGITS), "mười", "trăm", "nghìn", "ngàn"]);
const isNumberWord = (w: string): boolean =>
  WORD_STARTERS.has(w) || w === "mươi" || w in WORD_TAIL_DIGITS || WORD_FILLERS.has(w);

/** Giá trị của một chuỗi chữ số đếm: `hai mươi lăm` là 25, `mười hai` là 12, `hai nghìn` là 2000. */
function wordValue(words: readonly string[]): number {
  let total = 0;
  let current = 0;
  let last = 0;
  for (const w of words) {
    const d = WORD_DIGITS[w] ?? WORD_TAIL_DIGITS[w];
    if (d !== undefined) {
      current += d;
      last = d;
    } else if (w === "mười") {
      current += 10;
      last = 0;
    } else if (w === "mươi") {
      current = current - last + (last || 1) * 10;
      last = 0;
    } else if (w === "trăm") {
      current = (current || 1) * 100;
      last = 0;
    } else if (w === "nghìn" || w === "ngàn") {
      total += (current || 1) * 1000;
      current = 0;
      last = 0;
    }
  }
  return total + current;
}

interface Span extends FoundNumber {
  start: number;
  end: number;
}

function unitAround(text: string, start: number, end: number): string | null {
  const suffix = SUFFIX_UNIT.exec(text.slice(end));
  if (suffix) return suffix[1]!.toLocaleLowerCase("vi");
  const prefix = PREFIX_UNIT.exec(text.slice(0, start));
  return prefix ? prefix[1]!.toLocaleLowerCase("vi") : null;
}

function digitSpans(text: string): Span[] {
  const spans: Span[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const raw = m[0];
    const start = m.index;
    const end = start + raw.length;
    let value: number;
    let unit: string | null;
    if (m[1] !== undefined && m[2] !== undefined) {
      value = Number(m[1]) * 60 + Number(m[2]);
      unit = "clock";
    } else if (m[3] !== undefined && m[4] !== undefined) {
      value = Number(m[3]) * 60 + Number(m[4]);
      unit = "phút";
    } else {
      value = /^\d{1,3}(\.\d{3})+$/.test(raw) ? Number(raw.replace(/\./g, "")) : Number(raw.replace(",", "."));
      unit = unitAround(text, start, end);
    }
    // Dấu trừ ngay trước số là số âm, trừ khi trước dấu là một số khác (khoảng `45–60`, `45 – 60`).
    const before = text.slice(0, start);
    if (MINUS.test(before) && !/\d\s*$/u.test(before.slice(0, -1))) value = -value;
    if (Number.isFinite(value)) spans.push({ raw, value, unit, start, end });
  }
  return spans;
}

function wordSpans(text: string): Span[] {
  const lower = text.toLocaleLowerCase("vi");
  const tokens = [...lower.matchAll(/\p{L}+/gu)].map((m) => ({ w: m[0], start: m.index, end: m.index + m[0].length }));
  const spans: Span[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (!WORD_STARTERS.has(tokens[i]!.w)) {
      i += 1;
      continue;
    }
    let j = i;
    while (j + 1 < tokens.length && isNumberWord(tokens[j + 1]!.w) && /^\s+$/u.test(lower.slice(tokens[j]!.end, tokens[j + 1]!.start))) j += 1;
    const start = tokens[i]!.start;
    const end = tokens[j]!.end;
    const words = tokens.slice(i, j + 1).map((t) => t.w);
    spans.push({ raw: text.slice(start, end), value: wordValue(words), unit: unitAround(text, start, end), start, end });
    i = j + 1;
  }
  return spans;
}

/**
 * Mọi số trong `text`, theo thứ tự xuất hiện, có dấu và đơn vị. Đầu khoảng (`45–60 phút`) nhận đơn vị của cuối khoảng.
 * Chữ số hệ khác trả `value` `NaN`, không bao giờ có trong tập được phép.
 */
export function extractNumbers(text: string): FoundNumber[] {
  const cleaned = text.normalize("NFKC").replace(NAMED_DIGITS, (m) => " ".repeat(m.length));
  const spans = [...digitSpans(cleaned), ...wordSpans(cleaned)];
  for (const m of cleaned.matchAll(FOREIGN_DIGIT)) spans.push({ raw: m[0], value: Number.NaN, unit: null, start: m.index, end: m.index + m[0].length });
  spans.sort((a, b) => a.start - b.start);
  for (let k = spans.length - 2; k >= 0; k -= 1) {
    const a = spans[k]!;
    const b = spans[k + 1]!;
    if (a.unit === null && RANGE_GAP.test(cleaned.slice(a.end, b.start))) a.unit = b.unit;
  }
  return spans.map(({ raw, value, unit }) => ({ raw, value, unit }));
}

/** Đơn vị trong chữ ứng với `AdviceFigure.unit`; `null` khi chữ không có đơn vị riêng (Căng thẳng, điểm, tỉ số). */
const FIGURE_UNITS: Record<string, string> = {
  pct: "%",
  ms: "ms",
  bpm: "bpm",
  ml: "ml",
  kg: "kg",
  min: "phút",
  day: "ngày",
  clock: "clock",
  steps: "bước",
  strain: "strain",
};

/** Đơn vị khớp mọi đơn vị: số lấy từ JSON (`facts`, kê bài) không biết đơn vị hiển thị. */
const ANY_UNIT = "*";
const key = (v: number): string => (Math.round(v * 10) / 10).toString();
/** Chuỗi ngày hay thời điểm ISO (`2026-12-14`, `2026-12-14T06:15:00+07:00`): không phải số đo. */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;
/** Khoá JSON không mang số đo: mã, ngày, phiên bản, phần đã bỏ qua kèm lý do. */
const NON_MEASURE_KEY = /^(id|.*Id|date|.*Date|weekStart|.*At|algoVersion|version|skipped)$/;

/** Tập số được phép, so theo một chữ số thập phân, có dấu; số thực được phép cả bản làm tròn hiển thị. */
export class AllowedNumbers {
  private readonly units = new Map<string, Set<string | null>>();

  /** `unit = null`: số đọc từ chữ không kèm đơn vị; `"*"`: số từ JSON, khớp mọi đơn vị. */
  add(value: number, unit: string | null = ANY_UNIT): this {
    if (!Number.isFinite(value)) return this;
    for (const k of new Set([key(value), key(Math.round(value))])) {
      const set = this.units.get(k) ?? new Set();
      set.add(unit);
      this.units.set(k, set);
    }
    return this;
  }

  /** Mọi số đọc được trong chuỗi, kèm đơn vị; số không có đơn vị nhận `defaultUnit`. */
  addText(text: string, defaultUnit: string | null = null): this {
    for (const n of extractNumbers(text)) this.add(n.value, n.unit ?? defaultUnit);
    return this;
  }

  /**
   * Duyệt sâu một đối tượng JSON (`facts`, kê bài): lấy số đo và số trong chuỗi. Bỏ chuỗi ngày, thời điểm ISO và khoá
   * mã, ngày, phiên bản, `skipped`: số của chúng (ngày 1–31, tháng, năm) không phải số đo và sẽ mở toang tập được phép.
   */
  addDeep(value: unknown, depth = 0): this {
    if (depth > 8 || value === null || value === undefined) return this;
    if (typeof value === "number") return this.add(value, ANY_UNIT);
    if (typeof value === "string") return ISO_DATE.test(value.trim()) ? this : this.addText(value);
    if (Array.isArray(value)) for (const v of value) this.addDeep(v, depth + 1);
    else if (typeof value === "object") {
      for (const [k, v] of Object.entries(value)) if (!NON_MEASURE_KEY.test(k)) this.addDeep(v, depth + 1);
    }
    return this;
  }

  /** Số của một chip: giá trị, số trong nhãn và chữ hiển thị; phút từ một giờ trở lên thêm phần giờ, phần phút. */
  addFigure(f: AdviceFigure): this {
    const unit = f.unit === null ? null : (FIGURE_UNITS[f.unit] ?? null);
    this.add(f.value, unit).addText(f.label).addText(f.display, unit);
    if (f.unit === "min" && f.value >= 60) this.add(Math.floor(f.value / 60), "giờ").add(Math.round(f.value) % 60, "phút");
    return this;
  }

  /**
   * Số có trong tập: cùng giá trị và dấu; số kèm đơn vị cần cùng đơn vị (hoặc số từ JSON), số không đơn vị khớp mọi
   * đơn vị.
   */
  has(value: number, unit: string | null = null): boolean {
    if (!Number.isFinite(value)) return false;
    const set = this.units.get(key(value));
    if (set === undefined) return false;
    return unit === null || set.has(unit) || set.has(ANY_UNIT);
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

/** Số mà mô hình được thấy trong bản luật: chip (kèm đơn vị) và chữ (headline, an toàn, dòng, lý do). */
export function ruleNumbersOf(rules: DayAdvice): AllowedNumbers {
  const allowed = new AllowedNumbers();
  for (const f of adviceFigures(rules)) allowed.addFigure(f);
  for (const t of adviceTexts(rules)) allowed.addText(t);
  return allowed;
}

/**
 * Số hiện trên thẻ của một ngày: chip, chữ, kê bài, cảnh báo, tổng kết và ngày của lời khuyên. Tin Telegram chỉ được
 * dùng số trong tập này, để mọi số trong tin đều thấy được trên thẻ.
 */
export function cardNumbersOf(advice: DayAdvice): AllowedNumbers {
  const allowed = ruleNumbersOf(advice);
  allowed.addDeep(advice.prescription).addDeep(advice.alerts);
  if (advice.summary) allowed.addDeep({ ...advice.summary, figures: [] });
  for (const part of advice.date.split("-")) allowed.add(Number(part), null);
  return allowed;
}

/** Số trong `texts` không có trong `allowed`; rỗng là đạt. */
export function unknownNumbers(texts: readonly string[], allowed: AllowedNumbers): FoundNumber[] {
  return texts.flatMap((t) => extractNumbers(t)).filter((n) => !allowed.has(n.value, n.unit));
}

/**
 * Bản mô hình đạt bộ kiểm số khi mọi số trong chữ của nó có trong bản luật mà mô hình được xem, đúng dấu và đơn vị.
 * `facts` không vào tập: mô hình không thấy `facts`, nên số trùng với `facts` chỉ là ngẫu nhiên. Trả số lạ để log đếm
 * (không log chữ).
 */
export function checkAdviceNumbers(candidate: DayAdvice, rules: DayAdvice): { ok: boolean; unknown: FoundNumber[] } {
  const unknown = unknownNumbers(adviceTexts(candidate), ruleNumbersOf(rules));
  return { ok: unknown.length === 0, unknown };
}
