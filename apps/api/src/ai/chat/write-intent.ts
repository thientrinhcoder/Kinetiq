// Người dùng có thật sự nhờ ghi hay xoá không. Chỉ xét câu họ vừa gõ và câu trợ lý hỏi ngay trước đó; chữ từ công cụ, ghi
// nhớ hay mục tiêu không bao giờ tới đây. Phân vân thì coi là chưa nhờ: trợ lý hỏi lại, người dùng xác nhận một chữ.
import { foldVietnamese } from "./chat-format.js";

export type WriteIntent = "save" | "forget" | "journal";

export interface WriteRequest {
  /** Câu người dùng vừa gõ. */
  question: string;
  /** Câu trả lời của trợ lý đứng ngay trước câu hỏi trong hội thoại; `null` khi không có. */
  previousAnswer: string | null;
}

export interface WriteGrant {
  intents: ReadonlySet<WriteIntent>;
  /** Có khi người dùng chỉ xác nhận: nội dung ghi phải nằm trong câu đề nghị này. */
  proposal: string | null;
}

const NONE: WriteGrant = { intents: new Set(), proposal: null };

/** Biên từ có dấu; `\b` của JS không hiểu chữ tiếng Việt. */
const word = (source: string): RegExp => new RegExp(`(?<![\\p{L}\\d])(?:${source})(?![\\p{L}\\d])`, "iu");
/** Điều đã nói tới trước đó; `việc đó` hay `cái đó` quá mơ hồ để xoá. */
const THAT = "điều (?:đó|này|kia|ấy|trên|vừa|mình|tôi|em|bạn|về)";
/** `ghi nhớ kém`, `ghi nhớ của mình`: danh từ, không phải lời nhờ. */
const MEMORY_NOUN = "(?! (?:kém|tốt|ngắn|dài|lâu|của|bị|giảm|nào|gì|có|do|khi|thì|được))";
const HELP = "giúp|hộ|giùm|dùm|cho mình|cho tôi|cho em|cho anh|cho chị";
/** Lời dẫn được đứng trước động từ nhờ: `ok bạn ơi, hãy…`, `mình muốn bạn…`. */
const LEAD =
  "^(?:(?:ok|oke|ừ|ờ|à|dạ|vâng|vậy|thế|rồi|nhờ|bạn|anh|chị|em|trợ lý|kinetiq|ơi|hãy|làm ơn|vui lòng|xin|giúp|hộ|cho|(?:mình|tôi|em|anh|chị) (?:muốn|cần|nhờ)|thì|cũng|nhớ(?= ghi(?! nhớ)))\\s+)*";

/** Cụm lời nhờ, neo ở đầu vế: `phân tích thêm giúp mình nhật ký` không bắt đầu bằng lời nhờ ghi. */
const COMMANDS: ReadonlyArray<readonly [WriteIntent, string]> = [
  ["save", `nhớ (?:${HELP}|là|rằng|điều|việc|chuyện|nhé|kỹ|luôn|mình|tôi|em)`],
  ["save", `ghi nhớ${MEMORY_NOUN}`],
  ["save", `lưu (?:${HELP}|lại|điều|thông tin|vào ghi nhớ|ghi nhớ)(?!.*nhật ký)`],
  ["save", `đừng quên (?:${HELP}|là|rằng|điều|việc|chuyện|nhé|mình|tôi)`],
  ["forget", `quên (?:${HELP}|${THAT}|ghi nhớ)`],
  ["forget", `(?:xoá|xóa) (?:(?:${HELP}|mình|tôi|hết|một|cái|dòng|đi) )*(?:ghi nhớ|${THAT}|trí nhớ)`],
  ["forget", "bỏ (?:cái |dòng )?ghi nhớ"],
  ["forget", "(?:đừng|không cần|khỏi) (?:ghi )?nhớ (?:nữa|điều|việc|chuyện|cái|là|rằng|nó)"],
  ["journal", "(?:ghi|cập nhật|sửa|điền|note|log|lưu)(?: [\\p{L}\\d,]+){0,8}? nhật ký"],
  ["journal", "thêm(?: [\\p{L}\\d,]+){1,8}? vào nhật ký"],
  ["journal", "(?:thêm|ghi|note|log) (?:\\d+(?:[.,]\\d+)?|nửa|một|hai|ba|bốn|năm) (?:ly|cốc|tách|lon|chai|điếu|viên|gói)"],
  ["journal", `(?:ghi|note|log)(?: lại)? (?:${HELP})`],
  ["save", `ghi lại (?:${HELP}|là|rằng|điều)`],
  ["journal", "đánh dấu (?:hôm nay|hôm qua|ngày|mình|tôi|giúp|hộ)"],
];

/** Từ hỏi trước phần nội dung: `ghi nhật ký có tác dụng gì`. */
const QUESTION_WORD = word("gì|sao|nào|bao nhiêu|bao lâu|mấy|có nên|có cần|có phải|có tác dụng");
const QUESTION_END = /(?:^|\s)(?:không|chưa|hả|à|nhỉ|ko|hông|chăng)\s*$/iu;
const NEGATED_WRITE = word("(?:đừng|chớ|khỏi|thôi|không cần|không muốn|không được|ngừng|dừng)(?: có| phải| bao giờ)? (?:ghi|lưu|nhớ|thêm|xoá|xóa|sửa|cập nhật|note|log|đánh dấu)");
/** Nội dung bắt đầu sau các từ này; chữ trong đó tả điều cần ghi nên được có `không`, `gì`. */
const PAYLOAD = /\s(?:là|rằng)\s(?!gì|sao)|:/iu;
const NEEDS_HELPER = word(`${HELP}|nhé|đi|hãy|luôn|nha`);

/** Lời nhờ lịch sự ở dạng câu hỏi: `Bạn có thể ghi vào nhật ký là … không?`, `Nhớ giúp mình … được không?`. */
const POLITE_START = /^(?:(?:bạn|kinetiq|trợ lý) )?(?:có thể|làm ơn) /iu;
const POLITE_END = /\s(?:được không|được chứ|nhé|nha)\s*$/iu;
/** `Quên điều đó đi, cho mình xem…` thường chỉ là đổi đề tài: chỉ xoá khi cả tin nhắn là lời nhờ quên. */
const FORGET_THAT = new RegExp(`^(?:bạn |hãy |làm ơn |vui lòng )*quên ${THAT}`, "iu");

const lower = (text: string): string => text.normalize("NFC").toLowerCase().replace(/[^\S\n]+/gu, " ").trim();
const isUntoned = (text: string): boolean => foldVietnamese(text) === text.replace(/\s+/g, " ").trim();

/**
 * Chữ có dấu phải khớp đúng dấu (`thói quen` không phải `quên`). Cả tin nhắn không dấu thì so mọi mẫu ở dạng không dấu.
 */
function matcher(untoned: boolean): (pattern: RegExp) => RegExp {
  if (!untoned) return (pattern) => pattern;
  return (pattern) => new RegExp(foldPattern(pattern.source), pattern.flags);
}
/** Bỏ dấu của mẫu mà không đụng tới ký hiệu của biểu thức. */
const foldPattern = (source: string): string => source.normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

function requestedIntents(question: string): Set<WriteIntent> {
  const text = lower(question);
  const as = matcher(isUntoned(text));
  const intents = new Set<WriteIntent>();
  const payload = as(PAYLOAD);
  const isWhole = !/[,;.!?\n]./u.test(text);

  for (const [index, sentence] of (text.match(/[^.!?;\n]+[.!?;\n]*/gu) ?? []).entries()) {
    const isQuestion = sentence.includes("?");
    const body = sentence.replace(/[.!?;\n]+$/u, "").trim();
    // `Khỏi nhớ điều đó nữa` là lời nhờ quên, không phải lời từ chối.
    const forgets = COMMANDS.some(([intent, source]) => intent === "forget" && as(new RegExp(LEAD + `(?:${source})`, "iu")).test(body));
    if (!forgets && as(NEGATED_WRITE).test(body)) return new Set();
    let request = body;
    if (isQuestion || as(QUESTION_END).test(body)) {
      const polite = as(POLITE_START).test(body) || as(POLITE_END).test(body);
      // Hỏi khả năng (`bạn có thể ghi nhật ký không?`) khác với nhờ: lời nhờ có nội dung cần ghi hay chữ `giúp mình`.
      if (!polite || !(payload.test(body) || as(word(HELP)).test(body))) continue;
      request = body.replace(as(POLITE_START), "").replace(as(/\s(?:được )?(?:không|chứ)\s*$/iu), "");
    }
    // Dấu hai chấm mở phần nội dung, dấu phẩy trong đó không mở lời nhờ mới.
    const [head = ""] = request.split(":");
    for (const [part, clause] of head.split(/,| rồi | roi /u).entries()) {
      const asked = clause.trim();
      const [frame = ""] = asked.split(payload);
      if (as(QUESTION_WORD).test(frame)) continue;
      // Vế sau của câu kể (`mình tập đều, ghi nhật ký đều`) chỉ là lời nhờ khi có `giúp`, `nhé`, `đi`.
      if ((part > 0 || index > 0) && !as(NEEDS_HELPER).test(asked) && !/^(?:nhớ|ghi nhớ|đừng quên|quên|xoá|xóa)/u.test(asked)) continue;
      for (const [intent, source] of COMMANDS) if (as(new RegExp(LEAD + `(?:${source})(?![\\p{L}\\d])`, "iu")).test(asked) && !(intent === "forget" && !isWhole && as(FORGET_THAT).test(asked))) intents.add(intent);
    }
  }
  return intents;
}

const CONFIRM_WORDS = new Set(
  "ừ ừm ừa uh uhm ok oke okay okie yes yep chắc chắn tất nhiên được đồng ý vâng dạ có đúng chuẩn nhất trí ghi lưu nhớ xoá xóa quên làm đi luôn nhé nha ạ rồi vậy thế bạn mình giúp hộ cho nó điều đó vào nhật ký".split(" "),
);
const CONFIRM_CORE = new Set("ừ ừm ừa uh uhm ok oke okay okie yes yep chắc tất được đồng vâng dạ có đúng chuẩn nhất ghi lưu nhớ xoá xóa quên".split(" "));
const CONFIRM_MAX_WORDS = 8;

function isConfirmation(question: string): boolean {
  if (question.includes("?")) return false;
  const text = lower(question);
  const untoned = isUntoned(text);
  const has = (set: ReadonlySet<string>, w: string): boolean => set.has(w) || (untoned && [...set].some((item) => foldVietnamese(item) === w));
  const words = text.match(/[\p{L}\d]+/gu) ?? [];
  return words.length > 0 && words.length <= CONFIRM_MAX_WORDS && words.every((w) => has(CONFIRM_WORDS, w)) && has(CONFIRM_CORE, words[0]!);
}

const OFFER = word("(?:có )?muốn (?:mình|tôi|em)|mình (?:sẽ )?(?:ghi|lưu|nhớ|xoá|xóa|quên|thêm|cập nhật|sửa)[^?]*(?:nhé|được không|chứ)");
const PROPOSALS: ReadonlyArray<readonly [WriteIntent, RegExp]> = [
  ["journal", word("(?:ghi|thêm|cập nhật|sửa|lưu|đánh dấu)[^?]*nhật ký")],
  ["forget", word("(?:xoá|xóa|quên|bỏ)[^?]*(?:ghi nhớ|điều|chuyện|việc)|quên")],
  ["save", word("ghi nhớ|nhớ|lưu")],
];

/** Việc ghi mà câu hỏi cuối của trợ lý đề nghị; `null` khi câu cuối không phải lời đề nghị. */
function proposedWrite(answer: string): { intent: WriteIntent; proposal: string } | null {
  const last = (lower(answer).match(/[^.!?\n]+[.!?\n]*/gu) ?? []).at(-1)?.trim() ?? "";
  if (!last.endsWith("?") || !OFFER.test(last)) return null;
  const found = PROPOSALS.find(([, pattern]) => pattern.test(last));
  return found ? { intent: found[0], proposal: last } : null;
}

export function readWriteGrant({ question, previousAnswer }: WriteRequest): WriteGrant {
  const intents = requestedIntents(question);
  if (intents.size > 0) return { intents, proposal: null };
  if (previousAnswer === null || !isConfirmation(question)) return NONE;
  const offered = proposedWrite(previousAnswer);
  return offered ? { intents: new Set([offered.intent]), proposal: offered.proposal } : NONE;
}

const wordsOf = (text: string): string[] => foldVietnamese(text).match(/[a-z0-9]{2,}/g) ?? [];

/** Nội dung sắp ghi có đúng là điều đã đề nghị không: phần lớn số chữ phải nằm trong câu đề nghị. */
export function matchesProposal(content: string, proposal: string): boolean {
  const known = new Set(wordsOf(proposal));
  // Trợ lý hỏi `bạn`, ghi nhớ có thể viết `mình` hay `người dùng`.
  const words = wordsOf(content).filter((w) => !["minh", "toi", "ban", "nguoi", "dung"].includes(w));
  return words.length > 0 && words.filter((w) => known.has(w)).length / words.length >= 0.6;
}
