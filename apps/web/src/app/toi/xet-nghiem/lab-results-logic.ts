import { LAB_ANALYTES, OTHER_ANALYTE_LABEL, type CatalogAnalyte, type LabAnalyte, type LabResult } from "@kinetiq/contracts";
import { EMPTY_VALUE, formatLabValue, RANGE_DASH } from "@/lib/format";

/** Thứ tự chỉ số trong một lần khám: theo danh mục, `other` ở cuối. */
const ANALYTE_ORDER: readonly LabAnalyte[] = [...(Object.keys(LAB_ANALYTES) as CatalogAnalyte[]), "other"];

/** Ngày lịch `YYYY-MM-DD` của API thành `05/12/2026`; cắt chuỗi, không qua múi giờ nên không lệch ngày. */
export function formatLocalDate(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : EMPTY_VALUE;
}

/** Chữ hiển thị khi lần khám không ghi nơi khám. */
export const NO_LAB_NAME = "Không ghi nơi khám";

/** Phần của một dòng đủ để đặt tên hiển thị. */
type NamedLine = Pick<LabResult, "analyte" | "name">;

/** Tên danh mục; `other` dùng tên người dùng nhập, chưa có thì "Chỉ số khác". */
export function analyteDisplayName(line: NamedLine): string {
  if (line.analyte !== "other") return LAB_ANALYTES[line.analyte].name;
  return line.name?.trim() || OTHER_ANALYTE_LABEL;
}

/** Giá trị kèm đơn vị đúng như đã lưu, không quy đổi: `5,8 mmol/L`; không có đơn vị thì chỉ số. */
export function formatLabQuantity(value: number, unit: string): string {
  const text = formatLabValue(value);
  const trimmed = unit.trim();
  return trimmed ? `${text} ${trimmed}` : text;
}

export interface ReferenceDescription {
  /** Câu hiển thị, có ký hiệu `≤`, `≥`, gạch en. */
  visible: string;
  /** Câu cho trình đọc màn hình: ký hiệu đổi thành chữ ("nhỏ hơn hoặc bằng", "từ … đến …"). */
  spoken: string;
}

type ReferenceLine = Pick<LabResult, "refLow" | "refHigh" | "refText" | "unit">;

/**
 * Khoảng tham chiếu của một dòng. Có số thì dùng số (kèm đơn vị của dòng); không có số mà có `refText` thì
 * hiện nguyên văn trên phiếu; không có gì thì nói rõ phiếu không ghi.
 */
export function describeReference(line: ReferenceLine): ReferenceDescription {
  const unit = line.unit.trim();
  const withUnit = (text: string) => (unit ? `${text} ${unit}` : text);
  const { refLow, refHigh } = line;

  if (refLow !== null && refHigh !== null) {
    const low = formatLabValue(refLow);
    const high = formatLabValue(refHigh);
    return {
      visible: `Tham chiếu ${withUnit(`${low}${RANGE_DASH}${high}`)}`,
      spoken: `Tham chiếu ${withUnit(`từ ${low} đến ${high}`)}`,
    };
  }
  if (refHigh !== null) {
    const high = formatLabValue(refHigh);
    return {
      visible: `Tham chiếu ${withUnit(`≤ ${high}`)}`,
      spoken: `Tham chiếu ${withUnit(`nhỏ hơn hoặc bằng ${high}`)}`,
    };
  }
  if (refLow !== null) {
    const low = formatLabValue(refLow);
    return {
      visible: `Tham chiếu ${withUnit(`≥ ${low}`)}`,
      spoken: `Tham chiếu ${withUnit(`lớn hơn hoặc bằng ${low}`)}`,
    };
  }
  if (line.refText) {
    const text = `Trên phiếu: ${line.refText}`;
    return { visible: text, spoken: text };
  }
  const none = "Phiếu không ghi khoảng tham chiếu";
  return { visible: none, spoken: none };
}

export interface LabVisit {
  /** Khoá ổn định của lần khám: `measuredOn` và nơi khám. */
  key: string;
  measuredOn: string;
  labName: string | null;
  /** Dòng của lần khám theo thứ tự danh mục, rồi các dòng `other` theo tên A–Z. */
  results: LabResult[];
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b, "vi");
}

function compareInVisit(a: LabResult, b: LabResult): number {
  const byAnalyte = ANALYTE_ORDER.indexOf(a.analyte) - ANALYTE_ORDER.indexOf(b.analyte);
  if (byAnalyte !== 0) return byAnalyte;
  if (a.analyte === "other") {
    const byName = compareText(analyteDisplayName(a), analyteDisplayName(b));
    if (byName !== 0) return byName;
  }
  return compareText(a.createdAt, b.createdAt) || compareText(a.id, b.id);
}

function compareVisits(a: LabVisit, b: LabVisit): number {
  if (a.measuredOn !== b.measuredOn) return a.measuredOn < b.measuredOn ? 1 : -1;
  // Cùng ngày: lần khám có ghi nơi khám trước, theo tên A–Z.
  if (a.labName === null || b.labName === null) return a.labName === b.labName ? 0 : a.labName === null ? 1 : -1;
  return compareText(a.labName, b.labName);
}

/**
 * Nhóm các dòng theo cặp (`measuredOn`, `labName`), lần khám mới nhất trước. Hai lần khám cùng ngày ở hai
 * nơi khác nhau là hai nhóm; cùng ngày, cùng nơi (hoặc cùng không ghi nơi) là một nhóm.
 */
export function groupVisits(results: readonly LabResult[]): LabVisit[] {
  const visits = new Map<string, LabVisit>();
  for (const result of results) {
    const key = `${result.measuredOn}|${result.labName ?? ""}`;
    const visit = visits.get(key);
    if (visit) visit.results.push(result);
    else visits.set(key, { key, measuredOn: result.measuredOn, labName: result.labName, results: [result] });
  }
  const sorted = [...visits.values()].sort(compareVisits);
  for (const visit of sorted) visit.results.sort(compareInVisit);
  return sorted;
}

/** Mô tả lần khám: `Medlatec · 4 chỉ số`, hoặc `Không ghi nơi khám · 2 chỉ số`. */
export function describeVisit(visit: Pick<LabVisit, "labName" | "results">): string {
  return `${visit.labName ?? NO_LAB_NAME} · ${visit.results.length} chỉ số`;
}

/** Khoá để so cùng một chỉ số: mã danh mục, hoặc `other` kèm tên (không phân biệt hoa thường, gộp khoảng trắng). */
export function analyteKey(line: NamedLine): string {
  if (line.analyte !== "other") return line.analyte;
  return `other:${analyteDisplayName(line).toLocaleLowerCase("vi").replace(/\s+/g, " ")}`;
}

function isNewer(candidate: LabResult, current: LabResult): boolean {
  if (candidate.measuredOn !== current.measuredOn) return candidate.measuredOn > current.measuredOn;
  // Cùng ngày đo: dòng nhập sau coi là mới hơn.
  return compareText(candidate.createdAt, current.createdAt) > 0;
}

/** Kết quả mới nhất của từng chỉ số (`other` theo tên). */
export function latestPerAnalyte(results: readonly LabResult[]): LabResult[] {
  const latest = new Map<string, LabResult>();
  for (const result of results) {
    const key = analyteKey(result);
    const current = latest.get(key);
    if (!current || isNewer(result, current)) latest.set(key, result);
  }
  return [...latest.values()];
}

/**
 * Số chỉ số mà kết quả mới nhất nằm ngoài khoảng tham chiếu; thẻ "Nên liên hệ cơ sở y tế" hiện khi số này
 * lớn hơn 0. Kết quả cũ hơn của cùng chỉ số không tính, dù dòng đó vẫn giữ cờ riêng.
 */
export function countLatestOutOfRange(results: readonly LabResult[]): number {
  return latestPerAnalyte(results).filter((result) => result.outOfRange === true).length;
}
