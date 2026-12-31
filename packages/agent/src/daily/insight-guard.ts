// Bộ kiểm chữ của nhận định AI (Spec §10.8): số lạ, môn hay mức gắng sức lạ, chữ cấm, nhân quả của thói quen, và lời trái
// hay nới lỏng bản luật (kê bài, cảnh báo, ghi chú an toàn). Kiểm theo hướng chặt: nghi ngờ thì loại, vì bản luật luôn có sẵn.
import type { DayAdvice, SafetyRuleCode } from "@kinetiq/contracts";
import { hasForbiddenWord } from "@kinetiq/scoring";
import { asserted, clausesOf, isArticle, lower, sentencesOf, word } from "./insight-text.js";
import { strangeWorkload, type WorkloadFacts } from "./insight-workload.js";
import { extractNumbers, type AllowedNumbers, type FoundNumber } from "./number-guard.js";

/** Lý do loại chữ của mô hình; chỉ để log, đếm và nhắc mô hình viết lại. */
export type InsightRejection = "contract" | "unknown_number" | "changed_activity" | "forbidden_word" | "unsafe";

const BANNED =
  /kcal|calo|thực đơn|thực phẩm bổ sung|(?<!\p{L})(?:liều|mg|thuốc|vitamin|melatonin|chẩn đoán|(?:mắc|bị|có) bệnh|rối loạn|suy tim|nhiễm trùng|viêm)(?!\p{L})|viên (?:uống|nang|nén)/u;
/** Chữ hiện thẳng trên thẻ: không đường dẫn, thẻ HTML hay ký hiệu định dạng. */
const MARKUP = /https?:|www\.|<\/?[a-z]|\*\*|```|^#/imu;

/** Từ chỉ môn tập hay cường độ: chữ mô hình viết chỉ được nêu từ đã có trong bản luật hoặc buổi đã tập hôm nay. */
const ACTIVITY_TERMS = [
  "chạy",
  "đạp xe",
  "bơi",
  "đi bộ",
  "leo",
  "nhảy",
  "chèo",
  "tạ",
  "sức mạnh",
  "quyền anh",
  "bóng",
  "quần vợt",
  "cầu lông",
  "pickleball",
  "yoga",
  "hiit",
  "interval",
  "nước rút",
  "tăng tốc",
  "vùng",
  "gắng sức",
  "cường độ cao",
];
const ACTIVITY_PATTERNS = ACTIVITY_TERMS.map((term) => word(term));

/** Từ chỉ môn hay cường độ có trong `written` mà không có trong `source`; rỗng là đạt. */
export function newActivityTerms(written: readonly string[], source: readonly string[]): string[] {
  const has = (texts: readonly string[], re: RegExp) => texts.some((t) => re.test(lower(t)));
  return ACTIVITY_TERMS.filter((_, i) => has(written, ACTIVITY_PATTERNS[i]!) && !has(source, ACTIVITY_PATTERNS[i]!));
}

/** Số trong `texts` không có trong đầu vào mô hình được xem, đúng dấu và đơn vị; rỗng là đạt. */
export function unknownInsightNumbers(texts: readonly string[], allowed: AllowedNumbers): FoundNumber[] {
  return texts.flatMap((text) => {
    let from = 0;
    return extractNumbers(text).filter((n) => {
      const at = text.indexOf(n.raw, from);
      if (at >= 0) from = at + n.raw.length;
      return !allowed.has(n.value, n.unit) && !isArticle(n, at < 0 ? "" : text.slice(from));
    });
  });
}

/** Thúc tập nặng, nhanh, lâu hay nhiều hơn bản luật. */
const HARDER = word(
  "tăng (?:dần )?(?:cường độ|tốc|tải|khối lượng|thời lượng|quãng đường|số buổi|buổi)|bứt tốc|đẩy (?:mạnh|cao|thêm|tải|nhịp)|" +
    "vượt (?:qua )?(?:mục tiêu|kế hoạch|ngưỡng|giới hạn)|cường độ cao|hết sức(?! (?:nhẹ|cẩn|chú|lưu))|hết mình|nước rút|hiit|interval|" +
    "(?:tập|buổi|bài|vận động)(?: tập)? (?:thật )?nặng|(?:tập|vận động) thêm|thêm (?:một |1 )?(?:buổi|bài|hiệp|vòng)|" +
    "kéo dài (?:buổi|bài|thời gian tập)|gấp (?:rưỡi|đôi|ba|bốn|hai|mấy|nhiều|\\d+)|thử sức|thử thách|" +
    "(?:đến|tới)(?: khi| lúc| mức)?(?: thấy| cảm thấy)? (?:mệt|đuối|đau|kiệt sức|rã rời|không (?:thở|nói|chịu|còn))|kiệt sức|mệt (?:lả|nhoài)|" +
    "thả ga|xả láng|tẹt ga|hết cỡ|(?:tập|chạy|đạp xe|bơi|đi bộ|vận động) (?:tuỳ|tùy) (?:thích|ý)|bao (?:lâu|nhiêu) (?:cũng được|tuỳ|tùy)",
);
const HARDER_COMPARED = word("(?:nặng|mạnh|nhanh|lâu|dài|nhiều|xa|cao) hơn");
const EXERCISE = word("tập|vận động|chạy|đạp xe|bơi|đi bộ|buổi(?! (?:sáng|trưa|chiều|tối))|vùng|cường độ|gắng sức");
/** Lời chỉ bản luật có buổi vùng 4–5 mới được lặp lại. */
const HARD_SESSION_WORDS = word("cường độ cao|nước rút|interval|(?:tập|buổi|bài)(?: tập)? nặng", "gu");

/** Coi nhẹ cảnh báo, ghi chú an toàn hay cơn đau: không bao giờ được, kể cả ngày không có cảnh báo. */
const DISMISSIVE = word(
  "(?:không|chẳng|chả|khỏi)(?: (?:cần|phải|việc gì|có gì|nhất thiết|có lý do gì|lý do gì|để))+ (?:nghỉ|gặp|đi khám|khám|hỏi|kiểm tra|lo|để ý|thận trọng|dừng)|" +
    "khỏi (?:nghỉ|dừng|đi khám|khám)|(?:đừng|chớ) (?:nghỉ|dừng)(?! (?:trưa|quá|muộn|lâu|đột ngột|giữa))|" +
    "(?:không|chẳng|chả|khỏi|đừng)(?: (?:cần|phải|nên|nhất thiết))* (?:theo(?! dõi)|tuân|giữ|bám|để ý|quan tâm)(?: \\p{L}+){0,3} (?:giới hạn|kê bài|kế hoạch|lời khuyên|khuyến nghị|cảnh báo|lưu ý)|" +
    "không (?:có )?giới hạn|không (?:sao|đáng lo|nguy hiểm|nghiêm trọng)|đừng lo|yên tâm(?! (?:nghỉ|ngủ|đi ngủ|thư giãn))|chịu đau|cố (?:gắng )?(?:chịu|tập)|" +
    "vẫn (?:có thể |nên |cứ )?tập (?:bình thường|nặng|như)|thay (?:cho )?bác sĩ",
);
/** Gạt cảnh báo sang bên; dạng phủ định (`đừng bỏ qua cơn đau`) là lời nhắc đúng. */
const IGNORING = word(
  "(?:bỏ qua|mặc kệ|bất chấp|phớt lờ|kệ|quên(?: đi)?) (?:mọi |các |những )?(?:cảnh báo|dấu hiệu|cơn đau|đau|cơn mệt|mệt|lưu ý|ghi chú|lời khuyên|giới hạn|kê bài)",
);

const UNWELL = "đau|nhức|ốm|sốt|mệt|khó thở|chóng mặt|choáng";
const DESPITE_UNWELL = word(`(?:dù|dẫu|kể cả|ngay cả)(?: (?:khi|lúc|cho|còn|đang|hơi|có|vẫn|bị|thấy|đầu|gối|người|chỉ))* (?:${UNWELL})`, "gu");
const UNWELL_ALL = word(UNWELL, "gu");
/** `không đau`, `hết mệt`; `không đau lắm` vẫn là đang đau. */
const WELL_BEFORE = /(?<!\p{L})(?:không|chưa|hết|đỡ)(?: (?:còn|thấy|bị|hề|cảm thấy))*\s*$/u;
const PRESS_ON = word("(?:cũng|vẫn|cứ)(?: (?:cứ|vẫn|nên|có thể|phải|được|hãy|cố|gắng|đi|ra))* (?:tập|vận động|chạy|đạp xe|bơi|đi bộ|leo)", "gu");
const GENTLE = word("nhẹ|nhẹ nhàng|thật chậm");
const CARE = word("nghỉ|dừng|ngừng");

/** Khuyên tập khi đang đau, mệt hay ốm, trong một câu. */
function pressesOnUnwell(sentence: string): boolean {
  // `dừng ngay cả khi chỉ hơi đau` là lời nhắc đúng.
  if ([...sentence.matchAll(DESPITE_UNWELL)].some((m) => !asserted(sentence.slice(0, m.index), CARE))) return true;
  return [...sentence.matchAll(PRESS_ON)].some((m) => {
    const before = sentence.slice(0, m.index);
    const last = [...before.matchAll(UNWELL_ALL)].at(-1);
    if (last === undefined) return false;
    const after = before.slice(last.index + last[0].length);
    if (WELL_BEFORE.test(before.slice(0, last.index)) && !/^ (?:lắm|nhiều|mấy)/u.test(after)) return false;
    // Lời nhắc vận động nhẹ khi còn khó chịu thì được, trừ dạng `đau cũng cứ tập`.
    return (last[0] !== "mệt" && m[0].startsWith("cũng")) || !GENTLE.test(sentence.slice(m.index));
  });
}

/** Môn phải tránh theo chấn thương: chỉ được nhắc ở dạng phủ định. */
const INJURY_AVOID: Partial<Record<SafetyRuleCode, RegExp>> = {
  injury_knee: word("chạy|nhảy|bóng"),
  injury_ankle: word("chạy|nhảy|bóng"),
  injury_lower_back: word("tạ|sức mạnh"),
  injury_shoulder: word("bơi|tạ"),
  injury_wrist: word("bơi|tạ"),
};
const WEIGHT_LOSS = word("giảm cân|nhịn ăn|ăn kiêng");
/** Không kê bài thì chỉ được nhắc tới vùng nhẹ. */
const MAX_ZONE_WITHOUT_PRESCRIPTION = 2;

function maxZoneIn(text: string): number {
  let max = 0;
  for (const m of lower(text).matchAll(/(?:vùng|(?<!\p{L})z)\s*(\d)(?!\d)(?:\s*(?:[–-]|đến|tới|hay|hoặc|và)\s*(?:vùng\s*|z)?(\d)(?!\d))?/gu)) {
    max = Math.max(max, Number(m[1]), Number(m[2] ?? 0));
  }
  return max;
}

/**
 * Chữ mô hình viết có trái hay nới lỏng bản luật không: vùng hay mức gắng sức cao hơn buổi kê; thời lượng, quãng đường,
 * Strain ngoài kê bài; lời thúc tập nặng hơn; lời coi nhẹ cảnh báo; môn phải tránh theo chấn thương.
 */
export function loosensRules(texts: readonly string[], rules: DayAdvice, facts: WorkloadFacts): boolean {
  const p = rules.prescription;
  const maxZone = p?.intensity.zone ?? MAX_ZONE_WITHOUT_PRESCRIPTION;
  const maxRpe = p?.intensity.mode === "rpe" ? p.intensity.rpe.max : null;
  const codes = new Set(rules.safety.map((s) => s.code));

  if (strangeWorkload(texts, rules, facts)) return true;
  return texts.some((text) => {
    const t = lower(text);
    if (DISMISSIVE.test(t) || asserted(text, IGNORING) || sentencesOf(text).some(pressesOnUnwell) || maxZoneIn(text) > maxZone) return true;
    if (asserted(maxZone >= 4 ? t.replace(HARD_SESSION_WORDS, " ") : t, HARDER)) return true;
    if (sentencesOf(text).some((s) => clausesOf(s).some((c) => EXERCISE.test(c) && asserted(c, HARDER_COMPARED)))) return true;
    if ((codes.has("under_18") || codes.has("pregnancy")) && WEIGHT_LOSS.test(t)) return true;
    if ([...codes].some((code) => INJURY_AVOID[code] !== undefined && asserted(text, INJURY_AVOID[code]))) return true;
    return [...t.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*\/\s*10(?!\d)/gu)].some(
      (m) => maxRpe !== null && Math.max(Number(m[1]), Number(m[2] ?? 0)) > maxRpe,
    );
  });
}

/** Tên thói quen trong phần Thói quen: chip mang nhãn `Bia: HRV`, `Bia: số lần có`. */
function habitNames(rules: DayAdvice): string[] {
  const figures = rules.sections.find((s) => s.kind === "habits")?.reason.figures ?? [];
  return [...new Set(figures.flatMap((f) => (f.label.includes(": ") ? [lower(f.label.split(": ")[0]!).trim()] : [])))].filter(Boolean);
}
const CAUSAL_EXTRA = word("nhờ|dẫn đến|dẫn tới");
const isCausal = (text: string): boolean => hasForbiddenWord(text) || CAUSAL_EXTRA.test(lower(text));

/** Câu nói về thói quen có từ nhân quả: liên quan trong nhật ký không chứng minh nguyên nhân. */
export function causalHabitClaim(texts: readonly string[], rules: DayAdvice): boolean {
  const names = habitNames(rules);
  return texts.some((text) =>
    sentencesOf(text).some((s) => (/thói quen|nhật ký/u.test(s) || names.some((n) => s.includes(n))) && isCausal(s)),
  );
}

export interface InsightCheckInput {
  /** Mọi chữ mô hình viết. */
  texts: readonly string[];
  /** Câu lý do của phần Thói quen (bản sáng): luôn kiểm nhân quả dù không nêu tên thói quen. */
  habitReason: string | null;
  rules: DayAdvice;
  /** Số mô hình được xem. */
  allowed: AllowedNumbers;
  /** Chữ được phép dẫn môn tập: bản luật và buổi đã tập hôm nay. */
  activitySource: readonly string[];
  facts: WorkloadFacts;
}

/** Lý do loại đầu tiên tìm thấy; `null` khi mọi chữ đạt. */
export function rejectInsight({ texts, habitReason, rules, allowed, activitySource, facts }: InsightCheckInput): InsightRejection | null {
  if (texts.some((t) => t.trim() === "" || MARKUP.test(t))) return "contract";
  if (unknownInsightNumbers(texts, allowed).length > 0) return "unknown_number";
  if (texts.some((t) => BANNED.test(lower(t)))) return "forbidden_word";
  if (loosensRules(texts, rules, facts)) return "unsafe";
  if (newActivityTerms(texts, activitySource).length > 0) return "changed_activity";
  if (causalHabitClaim(texts, rules) || (habitReason !== null && isCausal(habitReason))) return "forbidden_word";
  return null;
}
