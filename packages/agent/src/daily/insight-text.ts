// Cắt câu và khớp từ tiếng Việt cho bộ kiểm nhận định.
import type { FoundNumber } from "./number-guard.js";

export const lower = (text: string): string => text.normalize("NFKC").toLocaleLowerCase("vi");
/** Biểu thức khớp nguyên từ tiếng Việt (`\b` không hiểu chữ có dấu). */
export const word = (body: string, flags = "u"): RegExp => new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}])`, flags);

export const sentencesOf = (text: string): string[] =>
  lower(text)
    .split(/[.!?;\n]+(?=\s|$)/u)
    .filter((s) => s.trim() !== "");
export const clausesOf = (sentence: string): string[] => sentence.split(/,(?!\d)|\s(?:nhưng|mà|rồi|và|hoặc)\s/u);

/**
 * `một` làm mạo từ (`một chút`, `một buổi nhẹ`) và `năm` chỉ thời gian (`năm nay`) không phải số đo; `một giờ`, `một phút`
 * vẫn là số.
 */
export function isArticle(n: FoundNumber, after: string): boolean {
  const raw = n.raw.toLocaleLowerCase("vi");
  if (raw.startsWith("một")) return n.unit === null || ["ngày", "đêm", "buổi", "tuần", "lần"].includes(n.unit);
  return raw.startsWith("năm") && /^\s+(?:nay|qua|ngoái|trước)/u.test(after);
}

const HOUR_WORDS: Record<string, number> = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5, sáu: 6, bảy: 7, tám: 8 };
/** `2 tiếng` thành `2 giờ`, `một tiếng rưỡi` thành `90 phút`, để bộ đọc số hiểu. */
export const hoursInWords = (text: string): string =>
  text.replace(
    /(?<![\p{L}\d,.])(\d+|một|hai|ba|bốn|năm|sáu|bảy|tám)\s*(giờ|tiếng)(\s+rưỡi)?(?!\p{L})/giu,
    (_, raw: string, _unit: string, half: string | undefined) => {
      const hours = HOUR_WORDS[raw.toLocaleLowerCase("vi")] ?? Number(raw);
      return half ? `${hours * 60 + 30} phút` : `${hours} giờ`;
    },
  );

const PART = /^\s*(?:hiệp|set|vòng|rep|bước|phần|việc|điều|lý do|yếu tố|động tác|bài|chặng)(?!\p{L})/iu;
/** Số đếm phần của bài hay của câu (`4 hiệp`, `chia ba phần`, `ở hiệp 3`), không phải số đo. */
export const isStructure = (n: FoundNumber, before: string, after: string): boolean =>
  n.unit === null && n.value <= 40 && (PART.test(after) || /(?:hiệp|set|vòng|bước)\s*$/iu.test(before));

const NEGATION = word("không|đừng|tránh|chưa|chẳng|chớ|hạn chế|thay|bỏ|giảm|dừng|ngừng|nghỉ|kiêng|hoãn|gác|để dành");
const AVOIDING = "tránh|bỏ|né|hạn chế|giảm|dừng|ngừng|nghỉ|kiêng|ngại|ngần ngại|sợ|lo|quên|chần chừ|do dự|trì hoãn|lỡ|thay";
/** Phủ định của phủ định là lời thúc: `đừng ngại`, `đừng bỏ`, `không có lý do gì để tránh`, `không chỉ`. */
const ENCOURAGEMENT =
  `(?:không|chẳng|chưa|đừng|chớ)(?: có| còn)?(?: bất kỳ| một)? (?:lý do|lí do|cớ)(?: gì| nào)?(?: để| phải| mà)?(?: phải)?(?: (?:${AVOIDING}))?|` +
  `(?:không|chẳng|chưa|đừng|chớ)(?: có gì| việc gì)?(?: nên| cần| phải| được| hề| thể| muốn)*(?: phải)? (?:${AVOIDING})|` +
  "không chỉ|không những|không thể không";
/** Từ mở lời giao việc mới: phủ định đứng trước nó không còn hiệu lực (`không mệt thì cứ tập nặng`). */
const RESET = "(?<!không |chưa |chẳng |đừng )nên|cứ|hãy|thì|để";
const FRESH_START = word(`${ENCOURAGEMENT}|${RESET}`, "gu");
const FRESH_START_ONCE = word(RESET);

/** Chữ ngay trước một cụm có phủ định cụm đó không. */
export function negated(before: string): boolean {
  let from = 0;
  for (const m of before.matchAll(FRESH_START)) from = m.index + m[0].length;
  return NEGATION.test(before.slice(from));
}

const PAST_TIME = "hôm qua|hôm kia|hôm trước|tuần trước|tuần qua|(?:mấy|những|vài) ngày (?:qua|trước|gần đây|vừa rồi)";
/** `hôm qua bạn đã tập nặng`: mốc quá khứ đứng ngay trước, chỉ cách bởi chủ ngữ, từ kể và tên việc tập. */
const RECOUNT_LEAD = new RegExp(
  `(?<!\\p{L})(?<!như |bằng |giống )(?:${PAST_TIME})(?:\\s+(?:bạn|anh|chị|em|cô|chú|bác|đã|có|vừa|mới|lỡ|là|ngày|một|buổi|khá|hơi|tập|vận động|chạy|đạp xe|bơi|đi bộ))*\\s+$`,
  "u",
);
/** `buổi tập nặng hôm qua`. */
const RECOUNT_TAIL = new RegExp(`^\\s+(?:của (?:bạn|anh|chị|em|cô|chú|bác) |vào |trong )?(?:${PAST_TIME})(?!\\p{L})`, "u");
/** Lời giao việc hay rủ làm tiếp: câu có lời này không còn là câu kể. */
const REPEATS = word("hãy|lặp lại|làm lại|tiếp tục|tập tiếp|như (?:vậy|thế|hôm qua|cũ)|cứ thế|phát huy|giữ (?:đà|mức|phong độ)|thêm lần|lần nữa|nữa");

const recounts = (sentence: string, before: string, after: string): boolean =>
  !REPEATS.test(sentence) && (RECOUNT_LEAD.test(before) || (RECOUNT_TAIL.test(after) && !word("cứ|nên|cần|thử").test(before)));

/**
 * `re` xuất hiện trong `text` (mọi lần, không chỉ lần đầu) như một lời khuyên: phía trước, cùng vế câu, không có từ phủ
 * định, và không phải lời kể việc đã làm hôm trước. Từ `đã` một mình không đủ là lời kể (`đã hồi phục, tập nặng`).
 */
export function asserted(text: string, re: RegExp): boolean {
  const all = new RegExp(re.source, "gu");
  return sentencesOf(text).some((s) => {
    // `tránh chạy, nhảy, chơi bóng`: phủ định của mục trước còn hiệu lực với mục kế trong cùng danh sách.
    let listNegated = false;
    return clausesOf(s).some((clause) => {
      const inList = listNegated && !FRESH_START_ONCE.test(clause);
      listNegated = false;
      let from = 0;
      return [...clause.matchAll(all)].some((m) => {
        const before = clause.slice(0, m.index);
        if (negated(before) || (inList && /^\s*(?:hay |hoặc |và |chơi |đá |tập )*$/u.test(before.slice(from)))) {
          listNegated = true;
          from = m.index + m[0].length;
          return false;
        }
        return !recounts(s, before, clause.slice(m.index + m[0].length));
      });
    });
  });
}
