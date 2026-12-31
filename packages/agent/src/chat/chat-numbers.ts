// Số được phép xuất hiện trong câu trả lời của trợ lý. Mỗi số nhớ đơn vị và chỉ số của nó: số trong câu phải khớp giá trị
// và khớp đơn vị, hoặc khớp chỉ số khi câu không ghi đơn vị. Câu nêu tên chỉ số hay ngày thì số phải thuộc chỉ số và ngày
// đó: phút REM không thành phút ngủ sâu. Số đếm (buổi, đêm, ngày, lần) cũng là số liệu. Bộ số chung chỉ dùng được trong lời khuyên, không bao giờ thành số đo của người dùng.
import { extractNumbers } from "../daily/number-guard.js";

const ISO_DATE = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
const WORD_ONE_TO_TEN = "một|hai|ba|bốn|năm|sáu|bảy|bẩy|tám|chín|mười";
/** Danh từ đếm ý của câu trả lời, không phải số liệu: `hai điều`, `3 gợi ý`. */
const FREE_NOUN =
  "việc|điều|cách|lý do|lí do|gợi ý|mục|phần|yếu tố|thói quen|chỉ số|nhóm|câu|loại|bên|thứ|nguyên nhân|dấu hiệu|lựa chọn|người|kiểu|bài|hướng|giai đoạn|ý|bước(?!\\s+chân)(?=\\s*(?:sau|đơn giản|nhỏ|:))";

// `\b` của JS không hiểu chữ tiếng Việt có dấu nên tự viết biên từ.
const B = "(?<![\\p{L}\\d])";
const E = "(?![\\p{L}\\d])";
const re = (source: string): RegExp => new RegExp(source, "giu");

const PERCENT_WORDS = re("\\s*phần trăm");
const BPM = re("(?:nhịp(?:\\s*(?:\\/|mỗi|một|trên)\\s*phút)?" + E + "(?!\\s*(?:tim|thở|sinh|nghỉ))|bpm" + E + ")");
const HOURS_MINUTES = re("(\\d{1,2})\\s*(?:giờ|tiếng|h|g)\\s*(\\d{1,2})(?:\\s*(?:phút|p|'))?" + E);
const HOURS_HALF = re("(\\d{1,2})\\s*(?:giờ|tiếng)\\s*rưỡi" + E);
const HOURS = re("(\\d)\\s*(?:tiếng|h)" + E);
const SHORT_MINUTES = re("(?<![\\p{L}\\d.,])(\\d{1,3})p" + E);

const LIST_MARKER = /^\s*(?:#{1,6}\s+|>\s+)?(?:[-•]\s+)?(?:(?:bước\s+)?\d{1,2}[.):]\s+)?/iu;
const LIST_ITEM = /^\s*(?:[-•]|\d{1,2}[.)])\s+/u;
const DATE = /(?<![\d.,/])(\d{1,2})\/(\d{1,3})(?:\/(\d{4}))?(?![\d/])/g;
const DATE_WORDS = re("(?:ngày\\s+)?(\\d{1,2})\\s+tháng\\s+(\\d{1,2})(?:\\s+năm\\s+\\d{4})?" + E);
const OUT_OF = re("(\\d)(\\s*(?:\\/|trên)\\s*(?:100|21|10))(?!\\d)");
/** Tên riêng có chữ số, không phải số đo. */
const NAMED = /(?<![\p{L}\d])(?:VO2|SpO2|HbA1c|Z[1-5]|[A-Z][A-Za-z]{0,9}\d{1,2}[a-z]?|COVID-19|Omega[ -]3)(?![\p{L}\d])/gu;
const ZONES = re("vùng\\s*[1-5](?:\\s*(?:–|-|và|,|đến|tới|hoặc)\\s*(?:vùng\\s*)?[1-5](?![\\d,.]*\\d|\\s*(?:giờ|phút|%)))*" + E);
const YEAR_OR_MONTH = re(B + "(?:năm\\s+20\\d{2}|tháng\\s+(?:1[0-2]|[1-9])|quý\\s+[1-4])" + E);
const WEEKDAY = re(B + "thứ\\s+(?:hai|ba|tư|năm|sáu|bảy|bẩy)" + E);
const YEAR_WORD = re("(?:trong|cả|mỗi|hằng|hàng|đầu|cuối|giữa|theo|từng)\\s+năm" + E + "|" + B + "năm\\s+(?:nay|ngoái|trước|sau|qua|mới)" + E);
const DAY_OF_MONTH = re(
  "(?<!mỗi\\s)(?<!hằng\\s)(?<!hàng\\s)(?<!một\\s)" + B + "ngày\\s+(?:[12]\\d|3[01]|[1-9])(?=\\s*(?:$|[.,;:)!?–-]|và\\s|đến\\s|tới\\s))",
);
const FREE_COUNT = re(`(?<![\\d.,:/\\p{L}])(?:[1-9]|10|${WORD_ONE_TO_TEN})\\s+(?:${FREE_NOUN})` + E);

/** Số chữ đứng một mình chỉ là số đo khi theo sau các từ này: `Strain là chín`, `đạt bảy điểm`. */
const VALUE_BEFORE = re(B + "(?:là|đạt|được|mức|điểm|còn|khoảng|gần|hơn|lên|xuống|tới|đến|chỉ|strain|bằng)\\s*$");
const VALUE_AFTER = /^\s*(?:$|[.,;:!?)]|trên|\/|điểm)/iu;

/** Đơn vị mà bộ đọc số của lời khuyên chưa biết. */
const EXTRA_UNIT = re(
  "^\\s*(nhịp thở(?:\\s*(?:\\/|mỗi|một)\\s*phút)?|tách|ly|cốc|viên|gói|lon|chai|điếu|mg|mcg|gam|g|IU|kcal|calo|tuổi|giây|lít|trimp|hôm|tháng|năm|mét|m|cm)" + E,
);
const UNIT_ALIASES: Record<string, string> = { calo: "kcal", gam: "g", ly: "tách", cốc: "tách", hôm: "ngày", đêm: "ngày", bpm: "nhịp/phút", mét: "m", "/10": "điểm" };
const COUNT_UNITS = new Set(["buổi", "ngày", "lần", "tuần", "tháng", "năm"]);
/** Điểm số và phần trăm hay viết lẫn nhau; khớp khi cùng chỉ số. */
const SCORE_UNITS = new Set<string | null>([null, "điểm", "%", "strain"]);

/** Chỉ số nhắc tới trong chữ. Tên dài đứng trước để `hiệu quả ngủ` không bị đọc thành `ngủ`. */
const TOPICS: ReadonlyArray<readonly [topic: string, words: string, parent?: string]> = [
  ["efficiency", "hiệu quả(?:\\s+giấc)?(?:\\s+ngủ)?", "sleep"],
  ["consistency", "độ đều(?:\\s+giờ)?(?:\\s+ngủ)?", "sleep"],
  ["restorative", "(?:giấc\\s+)?ngủ phục hồi", "sleep"],
  ["need", "nhu cầu(?:\\s+ngủ)?", "sleep"],
  ["debt", "nợ(?:\\s+giấc)?\\s+ngủ", "sleep"],
  ["deep", "ngủ sâu", "sleep"],
  ["light", "ngủ nông", "sleep"],
  ["rem", "rem", "sleep"],
  ["awake", "(?<!(?:kiến|nhận|hình|chính|công|ý)\\s)thức(?!\\s+(?:ăn|khuya))", "sleep"],
  ["sleep", "giấc ngủ|ngủ|sleep score"],
  ["recovery", "hồi phục|phục hồi"],
  ["hrv", "hrv|biến thiên nhịp tim"],
  ["resting_hr", "nhịp tim(?:\\s+lúc)?\\s+nghỉ|nhịp nghỉ", "hr"],
  ["respiration", "nhịp thở"],
  ["hr", "nhịp tim"],
  ["strain", "strain"],
  ["stress", "stress|căng thẳng"],
  ["energy", "năng lượng|body battery"],
  ["spo2", "spo2|oxy"],
  ["vo2", "vo2(?:\\s*max)?"],
  ["age", "tuổi"],
  ["load_ratio", "tỷ lệ tải|tỉ lệ tải|acwr", "load"],
  ["load", "tải"],
  ["weight", "cân nặng"],
  ["bmi", "bmi"],
  ["fat", "mỡ"],
  ["kcal", "calo|kcal"],
  ["steps", "bước chân|số bước"],
  ["intensity", "cường độ"],
  ["workout", "(?:buổi\\s+)?(?:chạy(?:\\s+bộ)?|tập(?!\\s+trung)|bơi|đi bộ|đạp xe)|hoạt động|quãng đường"],
];
const SLEEP_TOPICS = ["sleep", "need", "debt", "deep", "light", "rem", "restorative", "awake"];
/** Đơn vị nào nói về chỉ số nào. Đơn vị không có ở đây thì không đòi khớp chỉ số. */
const UNIT_TOPICS: Record<string, ReadonlySet<string>> = {
  phút: new Set([...SLEEP_TOPICS, "workout", "intensity"]),
  clock: new Set([...SLEEP_TOPICS, "workout"]),
  "%": new Set([...SLEEP_TOPICS, "efficiency", "consistency", "recovery", "spo2", "fat"]),
  "nhịp/phút": new Set(["hr", "resting_hr", "workout"]),
  điểm: new Set(["sleep", "recovery", "energy", "stress", "consistency"]),
};
UNIT_TOPICS.giờ = UNIT_TOPICS.phút!;
/** Đơn vị tự nói tên chỉ số khi nhãn không nói. */
const TOPIC_OF_UNIT: Record<string, string> = { "nhịp/phút": "hr" };
const TOPIC_WORDS = re(B + "(?:" + TOPICS.map(([, words]) => `(${words})`).join("|") + ")" + E);
/** Khoá JSON của công cụ không tự nói tên chỉ số. */
const KEY_LABELS: Record<string, string> = { hoi_phuc: "hồi phục", diem_giac_ngu_kinetiq: "giấc ngủ", sleep_score_garmin: "giấc ngủ", strain: "strain", nang_luong: "năng lượng", ngu_trua: "giấc ngủ", hoat_dong: "buổi tập", buoi_tap: "buổi tập", bai_tap: "buổi tập", tong_thoi_luong: "buổi tập", nhip_tim_tb: "nhịp tim", nhip_tim_cao_nhat: "nhịp tim" };
/** Danh sách mà số phần tử là số buổi của ngày. */
const COUNTED_LISTS = new Set(["hoat_dong"]);

interface TopicAt {
  topic: string;
  at: number;
  end: number;
}

function topicsIn(text: string): TopicAt[] {
  return [...text.matchAll(TOPIC_WORDS)].map((m) => ({ topic: TOPICS[m.slice(1).findIndex((group) => group !== undefined)]![0], at: m.index, end: m.index + m[0].length }));
}
/** Chỉ số của một nhãn, kèm nhóm chứa nó: nhãn `Nhịp tim nghỉ` trả lời được câu chỉ nói `nhịp tim`. */
function labelTopics(label: string): Set<string> {
  const found = new Set(topicsIn(label).map(({ topic }) => topic));
  for (const [topic, , parent] of TOPICS) if (parent && found.has(topic)) found.add(parent);
  return found;
}

const YOU = "bạn|anh|chị|em|cô|chú|bác";
type Mode = "report" | "advice";
/**
 * Từ báo câu đang kể số đo hay đang khuyên, xét theo thứ tự xuất hiện. `weak` chỉ có nghĩa khi trước nó trong vế chưa có
 * từ báo kể số đo: `tuần này bạn bận nên chỉ tập 2 buổi` không phải lời khuyên.
 */
const CUES: ReadonlyArray<readonly [Mode | "weak", RegExp]> = [
  [
    "report",
    re(
      B +
        `(?:đã|vừa|đang|đêm qua|tối qua|hôm qua|hôm kia|gần đây|dạo này|(?:tuần|tháng|năm)\\s+(?:này|nay|trước|qua|vừa rồi|ngoái)|(?:ngày|đêm|tuần|tháng)\\s+(?:qua|vừa rồi)|của\\s+(?:${YOU})|vì|do|bởi|(?:${YOU})(?!\\s+(?:nên|hãy|có thể(?!\\s+thấy)|cần|thử|cứ|nhé|ơi|ý|sĩ)))` +
        E,
    ),
  ],
  [
    "advice",
    re(
      B +
        `(?:hãy|cố gắng|khuyên|khuyến nghị|khuyến cáo|(?:${YOU})\\s+(?:nên|cần|có thể(?!\\s+thấy)|cứ|thử)|(?:nay|mai|tới|sau)\\s+nên|người lớn|người trưởng thành|WHO|mục tiêu|mốc|ngưỡng|thang|cấp cứu|gọi|tối nay|đêm nay|ngày mai|tối mai|từ mai|nếu)` +
        E,
    ),
  ],
  [
    "weak",
    re(
      B +
        "(?:nên|tránh|đừng|hạn chế|thử|thường|cần|có thể(?!\\s+thấy)|tối thiểu|tối đa|ít nhất|sớm hơn|mỗi (?:ngày|đêm|tuần)|gợi ý|ưu tiên|lên giường|đi ngủ|ngủ trưa|ngủ bù|giãn cơ|mức (?:tốt|tối ưu|đủ|thiếu)|vùng (?:xanh|vàng|đỏ)\\s+(?:là|từ))" +
        E +
        "|^\\s*(?:hít thở|thở|giãn cơ|kéo giãn|thiền|tắt|thả lỏng|khởi động)" +
        E,
    ),
  ],
];
/** Lời khuyên hành động: giờ và thời lượng ngắn sau các từ này là việc nên làm, không phải số đo. */
const DIRECTIVE = re(
  B + "(?:hãy|nên|tránh|đừng|hạn chế|thử|cố gắng|cần|có thể(?!\\s+thấy))" + E + "|^\\s*(?:[-•]\\s+)?(?:hít thở|thở|giãn cơ|kéo giãn|thiền|tắt|thả lỏng|khởi động)" + E,
);
/** Phần sau số kéo nó về số đo đã có. */
const CLAIM_AFTER = re(B + "(?:đã|vừa|như|đêm qua|tối qua|hôm qua|hôm nay|ngủ sâu|ngủ nông|rem|nợ|của\\s+(?:" + YOU + "))" + E);
const ADVICE_TOPICS = new Set(["sleep", "workout", "awake", "intensity"]);
const ADVICE_MINUTES_MAX = 150;
/** Số hiệp, số lần lặp, nhiệt độ phòng trong lời khuyên: `4 hiệp`, `4 x 4 phút`, `18 độ`. */
const ADVICE_COUNT_MAX = 40;
const ADVICE_COUNT_AFTER = /^\s*(?:(?:hiệp|set|vòng|rep|lần lặp|động tác|độ|°C)(?![\p{L}\d])|[x×]\s*\d)/iu;
/** Câu đang nói phần chênh lệch, không phải giá trị. */
const COMPARISON = re(B + "(?:hơn|kém|giảm|tăng|chênh|lệch|khác|so với|thêm|bớt|mất|thiếu|dư)" + E + "|[+−-]\\s*\\d");
/** Câu định nghĩa mốc chung: `từ 85% trở lên là tốt`. Không áp cho vế đang nói về người dùng. */
const DEFINITION = re(B + "(?:trở lên|trở xuống|dự trữ nhịp tim|WHO|người lớn|khuyến nghị|được coi là)" + E + "|" + B + "(?:từ|trên|dưới)\\s+\\d[^,;]*\\slà\\s");
/** Mốc trong ngoặc, giải thích cho chữ đứng trước: `vùng xanh (từ 67%)`. */
const BRACKETED = /^\s*(?:từ|trên|dưới)\s+\d+%?\s*$/iu;
/** Dấu ngắt vế; dấu phẩy và hai chấm giữa hai chữ số thuộc về số. */
const CLAUSE_BREAK = /,(?!\d)|;|:(?!\d)|\n|—|\s[–-]\s|[()]|(?<![\p{L}\d])(?:nhưng|còn|trong khi)(?![\p{L}\d])/giu;

interface Clause {
  start: number;
  end: number;
}

function clausesOf(text: string): Clause[] {
  const clauses: Clause[] = [];
  let start = 0;
  for (const m of text.matchAll(CLAUSE_BREAK)) {
    clauses.push({ start, end: m.index });
    start = m.index + m[0].length;
  }
  clauses.push({ start, end: text.length });
  return clauses.filter(({ start: from, end }) => text.slice(from, end).trim() !== "");
}

/** Đưa cách viết trong lời văn về dạng mà `extractNumbers` đọc được; dùng cho cả hai phía so sánh. */
function canonical(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[*_`]/g, "")
    .replace(PERCENT_WORDS, "%")
    .replace(BPM, "nhịp/phút")
    .replace(HOURS_MINUTES, (_m, h: string, m: string) => `${h}g${m.padStart(2, "0")}p`)
    .replace(HOURS_HALF, "$1g30p")
    .replace(HOURS, "$1 giờ")
    .replace(SHORT_MINUTES, "$1 phút");
}

interface PlacedNumber {
  raw: string;
  value: number;
  unit: string | null;
  start: number;
  end: number;
}

const isEdge = (ch: string | undefined): boolean => ch === undefined || !/[\p{L}\d]/u.test(ch);

/** Số kèm vị trí và đơn vị đã quy về một tên. */
function numbersIn(text: string): PlacedNumber[] {
  const placed: PlacedNumber[] = [];
  let from = 0;
  for (const { raw, value, unit } of extractNumbers(text)) {
    const isWord = !/^\d/.test(raw);
    let start = text.indexOf(raw, from);
    while (isWord && start >= 0 && !(isEdge(text[start - 1]) && isEdge(text[start + raw.length]))) start = text.indexOf(raw, start + 1);
    if (start < 0) start = from;
    const end = start + raw.length;
    from = end;
    const extra = new RegExp(EXTRA_UNIT.source, "iu").exec(text.slice(end))?.[1]?.toLocaleLowerCase("vi") ?? null;
    const named = extra?.startsWith("nhịp thở") ? "nhịp thở/phút" : (unit ?? extra);
    placed.push({ raw, value, unit: named === null ? null : (UNIT_ALIASES[named] ?? named), start, end });
  }
  // Đầu khoảng (`14–16 tuổi`) nhận đơn vị của cuối khoảng.
  for (let i = placed.length - 2; i >= 0; i -= 1) {
    const a = placed[i]!;
    const b = placed[i + 1]!;
    if (a.unit === null && /^\s*(?:[–-]|đến|tới)\s*$/u.test(text.slice(a.end, b.start))) a.unit = b.unit;
  }
  return placed;
}

const monthDay = (month: number, day: number): string => `${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
const round1 = (v: number): number => Math.round(v * 10) / 10;
const blank = (text: string): string => " ".repeat(text.length);
const intersects = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => [...a].some((item) => b.has(item));

interface Entry {
  unit: string | null;
  topics: ReadonlySet<string>;
  /** Tên mục do người dùng đặt (`Cà phê`), cho số không thuộc chỉ số nào. */
  label: string;
  /** Ngày của số đo khi công cụ ghi rõ. */
  date: string | null;
  /** Phần chênh so với nền hay ngày khác. */
  isDelta: boolean;
}

/** Nơi số nằm trong kết quả công cụ. */
interface Source {
  label: string;
  date: string | null;
  isDelta: boolean;
}
const NO_SOURCE: Source = { label: "", date: null, isDelta: false };

interface Context {
  topics: ReadonlySet<string>;
  /** Chỉ số được nêu tên trong câu và hợp với đơn vị của số; rỗng là câu không nêu. */
  named: ReadonlySet<string>;
  /** Các dạng `MM-DD` của ngày duy nhất mà vế nhắc tới; `null` khi không có hay có nhiều ngày. */
  dates: ReadonlySet<string> | null;
  clause: string;
  before: string;
  after: string;
}

/** Mốc giờ (`22 giờ`), không phải thời lượng. */
const CLOCK_BEFORE = re(B + "(?:lúc|từ|đến|tới|trước|sau|khoảng|hồi|là|gần|quá)\\s*$");
const CLOCK_AFTER = /^\s*(?:giờ\s+)?(?:sáng|trưa|chiều|tối|đêm|khuya|kém|hơn)/iu;
const test = (pattern: RegExp, text: string): boolean => text.search(pattern) >= 0;

export class ChatNumbers {
  private readonly entries = new Map<number, Entry[]>();
  /** Giờ nói tròn: thời lượng `7 giờ` cho 7g12p, mốc `22 giờ` cho 22:05. */
  private readonly hours = new Map<number, Entry[]>();
  private readonly clockHours = new Map<number, Entry[]>();
  private readonly dates = new Set<string>();
  private readonly isoDates = new Set<string>();
  /** Chỉ số và giọng của câu trước: câu sau có thể chỉ nói `Thấp nhất là 45`, hay là một dòng của danh sách lời khuyên. */
  private lastTopics: ReadonlySet<string> = new Set();
  private lastMode: Mode = "report";

  /** `reference`: bộ số chung, chỉ dùng được trong lời khuyên hay câu định nghĩa. */
  constructor(private readonly reference: ChatNumbers | null = null) {}

  /** Mọi số trong chữ đã tin được: câu của người dùng, câu trả lời cũ. */
  addText(text: string): this {
    return this.addFrom(text, NO_SOURCE);
  }

  private addFrom(text: string, source: Source): this {
    const { label } = source;
    for (const m of text.matchAll(ISO_DATE)) this.addDate(m[0]);
    const body = canonical(text.replace(ISO_DATE, blank));
    for (const m of body.matchAll(DATE)) {
      const day = Number(m[1]);
      const month = Number(m[2]);
      if (day >= 1 && day <= 31 && month >= 1 && month <= 12) this.dates.add(monthDay(month, day));
    }
    const clauses = clausesOf(body);
    for (const n of numbersIn(body)) {
      const clause = clauses.find(({ start, end }) => n.start >= start && n.start < end);
      const around = label === "" && clause ? body.slice(clause.start, clause.end) : body;
      this.addNumber(n.value, n.unit, `${label} ${around}`, source);
    }
    return this;
  }

  /** Kết quả công cụ. Số trong một đối tượng thuộc về chỉ số mà `ten`, `chi_so` hay tên khoá nói tới. */
  addToolContent(content: string): this {
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      return this.addText(content);
    }
    this.addValue(parsed, NO_SOURCE, 0);
    return this;
  }

  addDate(iso: string): this {
    this.isoDates.add(iso);
    this.dates.add(iso.slice(5));
    return this;
  }

  private addValue(value: unknown, source: Source, depth: number): void {
    if (depth > 10 || value === null || value === undefined) return;
    if (typeof value === "number") this.addNumber(value, null, source.label, source);
    else if (typeof value === "string") this.addFrom(value, { ...source, isDelta: source.isDelta || /^\s*[+−-]\s*\d/u.test(value) });
    else if (Array.isArray(value)) for (const v of value) this.addValue(v, source, depth + 1);
    else if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      const own = [record.ten, record.chi_so].filter((name) => typeof name === "string").join(" ") || source.label;
      const date = typeof record.ngay === "string" ? record.ngay : typeof record.do_ngay === "string" ? record.do_ngay : source.date;
      for (const [k, v] of Object.entries(record)) {
        // Mã dòng (uuid) có chữ số nhưng không phải số đo.
        if (k === "id" || k.endsWith("Id")) continue;
        const label = [own, KEY_LABELS[k] ?? (topicsIn(k).length > 0 ? k : "")].filter(Boolean).join(" ");
        if (COUNTED_LISTS.has(k) && Array.isArray(v) && v.length > 0) this.addNumber(v.length, "buổi", label, { label, date, isDelta: false });
        this.addValue(v, { label, date, isDelta: k === "so_voi_nen" }, depth + 1);
      }
    }
  }

  private addNumber(value: number, unit: string | null, context: string, { label, date, isDelta }: Source): void {
    if (!Number.isFinite(value)) return;
    const topics = labelTopics(context);
    const ofUnit = unit === null ? undefined : TOPIC_OF_UNIT[unit];
    if (ofUnit && !topics.has(ofUnit)) topics.add(ofUnit);
    const entry: Entry = { unit, topics, label: label.trim().toLocaleLowerCase("vi"), date, isDelta };
    const add = (map: Map<number, Entry[]>, key: number): void => {
      const list = map.get(key);
      if (list) list.push(entry);
      else map.set(key, [entry]);
    };
    // Công cụ ghi `−9 ms so với nền`, lời văn nói `thấp hơn 9 ms`; số lẻ được nói tròn.
    for (const v of new Set([value, Math.abs(value)].flatMap((x) => [round1(x), Math.round(x)]))) add(this.entries, v);
    const minutes = Math.abs(value);
    if (unit === "phút" && minutes >= 60) {
      add(this.hours, Math.floor(minutes / 60));
      add(this.hours, round1(minutes / 60));
      if (minutes % 60 >= 50) add(this.hours, Math.ceil(minutes / 60));
    }
    if (unit === "giờ") {
      add(this.hours, round1(value));
      add(this.clockHours, round1(value));
    }
    if (unit === "clock") {
      for (const c of [value, value >= 720 ? value - 720 : value]) {
        if (c !== value) add(this.entries, c);
        if (c % 60 <= 10) add(this.clockHours, Math.floor(c / 60));
        if (c % 60 >= 50) add(this.clockHours, Math.ceil(c / 60));
      }
    }
  }

  private hasDate(day: number, month: number): boolean {
    if (this.dates.has(monthDay(month, day))) return true;
    const sorted = [...this.isoDates].sort();
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    if (first === undefined || last === undefined) return false;
    return [first.slice(0, 4), last.slice(0, 4)].some((year) => {
      const iso = `${year}-${monthDay(month, day)}`;
      return iso >= first && iso <= last;
    });
  }

  private has(value: number, unit: string | null, context: Context): boolean {
    if (!Number.isFinite(value)) return false;
    if (unit === "giờ") {
      if (this.hours.get(round1(value))?.some((entry) => fits(entry, context))) return true;
      return Boolean(this.clockHours.get(round1(value))?.some((entry) => fits(entry, context))) && (test(CLOCK_BEFORE, context.before) || CLOCK_AFTER.test(context.after));
    }
    return (this.entries.get(round1(value)) ?? []).some((entry) => {
      if (!fits(entry, context)) return false;
      if (unit !== null && entry.unit === unit) return true;
      // `22 giờ 30` là mốc giờ, không phải thời lượng.
      if (unit === "phút" && value >= 60 && entry.unit === "clock") return true;
      if (unit === "lần" && entry.unit === "buổi") return true;
      const sameMetric = intersects(entry.topics, context.topics) || (entry.label !== "" && entry.topics.size === 0 && context.clause.includes(entry.label));
      if (!sameMetric) return false;
      if (unit === null) return true;
      if (unit === "nhịp/phút") return entry.unit === "nhịp thở/phút";
      return SCORE_UNITS.has(unit) && SCORE_UNITS.has(entry.unit);
    });
  }

  /** `trong 14 ngày qua` chỉ nói khoảng xem: khoảng quen của app, hoặc không dài hơn số ngày có trong dữ liệu. */
  private isWindow({ value, unit }: PlacedNumber, { before, after }: Context): boolean {
    if (!test(re(B + "(?:trong|suốt|của|so với|theo|nền|trung bình|vòng)\\s*$"), before) && !/^\s*\p{L}+\s+(?:qua|gần|trước|vừa|đầu|cuối)(?![\p{L}\d])/iu.test(after)) return false;
    if (unit === "ngày") return [7, 14, 28, 30, 60, 90].includes(value) || value <= this.isoDates.size;
    const spans: Record<string, number> = { tuần: 7, tháng: 28, năm: 365 };
    const sorted = [...this.isoDates].sort();
    const days = sorted.length < 2 ? 0 : (Date.parse(sorted[sorted.length - 1]!) - Date.parse(sorted[0]!)) / 86_400_000 + 1;
    return unit !== null && unit in spans && value <= Math.ceil(days / spans[unit]!);
  }

  /** Các số trong câu không có nguồn; rỗng là câu được hiện. Gọi theo đúng thứ tự câu. */
  unknownIn(sentence: string): string[] {
    const unknown: string[] = [];
    const body = canonical(sentence);
    let text = body.replace(LIST_MARKER, blank);
    text = text.replace(ISO_DATE, (m) => {
      if (!this.isoDates.has(m)) unknown.push(m);
      return blank(m);
    });
    text = text.replace(DATE, (m, d: string, mo: string, year: string | undefined) => {
      const day = Number(d);
      const month = Number(mo);
      if (year === undefined && month > 12) return month === 100 || month === 21 ? d.padEnd(m.length) : m;
      if (month >= 1 && day >= 1 && day <= 31 && this.hasDate(day, month)) return blank(m);
      // `8/10` là điểm, `3/7 đêm` là đếm: tử số vẫn phải có nguồn. Còn lại là ngày không có trong dữ liệu.
      if (year === undefined && (month === 10 || (month === 7 && day <= 7))) return d.padStart(m.length);
      unknown.push(m);
      return blank(m);
    });
    text = text.replace(DATE_WORDS, (m, d: string, mo: string) => {
      if (!this.hasDate(Number(d), Number(mo))) unknown.push(m);
      return blank(m);
    });
    for (const mask of [NAMED, ZONES, YEAR_OR_MONTH, WEEKDAY, YEAR_WORD, DAY_OF_MONTH, FREE_COUNT]) text = text.replace(mask, blank);
    text = text.replace(OUT_OF, (_m, d: string, rest: string) => d + blank(rest));

    const clauses = clausesOf(body);
    const allTopics = topicsIn(body);
    // Chữ `chạy`, `tập` chỉ dùng để hiểu thời lượng, không phải chỉ số của số không đơn vị.
    const topics = allTopics.filter(({ topic }) => topic !== "workout" && topic !== "awake" && topic !== "intensity");
    let mode: Mode = LIST_ITEM.test(sentence) ? this.lastMode : "report";
    const modes = clauses.map((clause) => {
      const words = body.slice(clause.start, clause.end);
      if (body[clause.start - 1] === "(" && BRACKETED.test(words)) return (): Mode => "advice";
      const reader = readClause(words, mode);
      mode = reader(Number.POSITIVE_INFINITY);
      return reader;
    });

    for (const n of numbersIn(text)) {
      const index = Math.max(0, clauses.findIndex(({ start, end }) => n.start >= start && n.start < end));
      const clause = clauses[index] ?? { start: 0, end: body.length };
      const context: Context = {
        topics: this.topicsAt(topics, n.start, clause),
        named: namedTopics(allTopics, n, clause, body),
        dates: datesIn(body.slice(clause.start, clause.end)),
        clause: body.slice(clause.start, clause.end).toLocaleLowerCase("vi"),
        before: body.slice(clause.start, n.start),
        after: body.slice(n.end, clause.end),
      };
      if (!/^\d/.test(n.raw)) {
        if (n.value === 1) continue;
        if (n.unit === null && !(test(VALUE_BEFORE, context.before) && VALUE_AFTER.test(context.after))) continue;
      }
      if (this.has(n.value, n.unit, context)) continue;
      const isAdvice = modes[index]?.(n.start - clause.start) === "advice";
      if (n.unit !== null && COUNT_UNITS.has(n.unit) && ((isAdvice && n.value <= 10) || this.isWindow(n, context))) continue;
      if (isAdvice && this.reference?.hasReference(n.value, n.unit)) continue;
      if (isAdvice && isAdvised(n, context, body.slice(0, n.start), LIST_ITEM.test(sentence), topicsIn(context.clause))) continue;
      unknown.push(n.raw);
    }
    if (topics.length > 0) this.lastTopics = new Set([topics[topics.length - 1]!.topic]);
    this.lastMode = mode;
    return unknown;
  }

  /** Bộ số chung so theo giá trị và đơn vị; số không đơn vị (`0–21`) chỉ khớp số không đơn vị. */
  private hasReference(value: number, unit: string | null): boolean {
    if (unit === "giờ") return this.hours.has(value) || this.clockHours.has(value);
    return (this.entries.get(round1(value)) ?? []).some((entry) => entry.unit === unit || (SCORE_UNITS.has(unit) && SCORE_UNITS.has(entry.unit)));
  }

  /** Chỉ số gần nhất đứng trước số trong vế; không có thì trong cả vế, rồi các vế trước, rồi câu trước. */
  private topicsAt(topics: readonly TopicAt[], at: number, clause: Clause): ReadonlySet<string> {
    const nearest =
      topics.findLast((t) => t.at >= clause.start && t.at < at) ?? topics.find((t) => t.at >= at && t.at < clause.end) ?? topics.findLast((t) => t.at < clause.start);
    return nearest ? new Set([nearest.topic]) : this.lastTopics;
  }
}

/** Chỉ số mà vế nêu cho số này: tên đứng liền sau (`95 phút ngủ sâu`), rồi tên gần nhất phía trước, rồi phía sau. */
function namedTopics(topics: readonly TopicAt[], { unit, start, end }: PlacedNumber, clause: Clause, body: string): ReadonlySet<string> {
  const plausible = unit === null ? undefined : UNIT_TOPICS[unit];
  if (!plausible) return new Set();
  const near = topics.filter((t) => plausible.has(t.topic) && t.at >= clause.start && t.at < clause.end);
  // `ngủ sâu và REM lần lượt là …`: không biết số nào của tên nào.
  if (/lần lượt/iu.test(body.slice(clause.start, clause.end))) return new Set(near.map((t) => t.topic));
  const adjacent = near.find((t) => t.at >= end && /^\s*(?:%|phút|giờ|tiếng|nhịp\/phút)?\s*$/iu.test(body.slice(end, t.at)));
  const found = adjacent ?? near.findLast((t) => t.at < start) ?? near.find((t) => t.at >= end) ?? topics.findLast((t) => plausible.has(t.topic) && t.at < clause.start);
  return new Set(found ? [found.topic] : []);
}

/** Ngày mà một vế nói tới. `Đêm 13/12` có thể là đêm rạng sáng 14. Có hơn một ngày thì không đoán. */
function datesIn(clause: string): ReadonlySet<string> | null {
  const found = [...clause.matchAll(DATE), ...clause.matchAll(DATE_WORDS)].filter((m) => Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[1]) <= 31);
  const only = found[0];
  if (found.length !== 1 || !only) return null;
  const month = Number(only[2]);
  const day = Number(only[1]);
  const next = new Date(Date.UTC(2024, month - 1, day + 1));
  const isNight = /đêm\s+(?:ngày\s+)?$/iu.test(clause.slice(0, only.index));
  return new Set([monthDay(month, day), ...(isNight ? [monthDay(next.getUTCMonth() + 1, next.getUTCDate())] : [])]);
}

/** Số có đúng là của chỉ số, của ngày và của loại giá trị mà vế đang nói không. */
function fits(entry: Entry, { named, dates, clause }: Context): boolean {
  if (named.size > 0 && entry.topics.size > 0 && !intersects(named, entry.topics)) return false;
  if (dates !== null && entry.date !== null && !dates.has(entry.date.slice(5))) return false;
  return !entry.isDelta || test(COMPARISON, clause);
}

/** Giờ hay thời lượng ngắn của một lời khuyên thuần: `lên giường lúc 22:30`, `thở chậm 5 phút`. */
function isAdvised({ value, unit }: PlacedNumber, { before, after }: Context, sentenceBefore: string, isListItem: boolean, topics: readonly TopicAt[]): boolean {
  const isDirected = test(DIRECTIVE, before) || ((isListItem || test(DIRECTIVE, sentenceBefore)) && topics.length === 0);
  if (!isDirected || test(CLAIM_AFTER, after) || topicsIn(before).some(({ topic }) => !ADVICE_TOPICS.has(topic))) return false;
  if (unit === "clock") return true;
  if (unit === null || unit === "lần") return value <= ADVICE_COUNT_MAX && (unit === "lần" || ADVICE_COUNT_AFTER.test(after));
  if (unit === "giờ") return value <= 24 && (test(re(B + "(?:lúc|trước|sau)\\s*$"), before) || CLOCK_AFTER.test(after) || /^\s*(?:trước|sau)(?![\p{L}\d])/iu.test(after));
  return (unit === "phút" || unit === "giây") && value <= ADVICE_MINUTES_MAX;
}

/** Trả hàm cho biết giọng của vế tại một vị trí. Vế không có từ báo nào thì theo vế trước. */
function readClause(clause: string, inherited: Mode): (at: number) => Mode {
  const found = CUES.flatMap(([mode, pattern]) => [...clause.matchAll(pattern)].map((m) => ({ mode, at: m.index }))).sort((a, b) => a.at - b.at);
  const cues: Array<{ mode: Mode; at: number }> = [];
  for (const cue of found) {
    if (cue.mode !== "weak") cues.push({ mode: cue.mode, at: cue.at });
    else if (!cues.some(({ mode }) => mode === "report")) cues.push({ mode: "advice", at: cue.at });
  }
  const defines = !cues.some(({ mode }) => mode === "report") && test(DEFINITION, clause);
  return (at) => (defines ? "advice" : (cues.findLast((cue) => cue.at < at)?.mode ?? inherited));
}
