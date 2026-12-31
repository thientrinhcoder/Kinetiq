// Bộ kiểm chữ của phần AI viết (Spec §10.8). AI được tự soạn bài tập, lời khuyên và lưu ý theo kiến thức chung; bộ kiểm chỉ
// chặn: số đo sai của người dùng, vượt giới hạn hồ sơ an toàn, coi nhẹ cảnh báo, chẩn đoán, và thuốc hay liều dùng. Nghi ngờ
// thì loại, vì bản luật luôn có sẵn.
import type { DayAdvice, SafetyRuleCode } from "@kinetiq/contracts";
import { hasForbiddenWord } from "@kinetiq/scoring";
import { isUnwellDay, type WorkoutBounds } from "./ai-workout.js";
import { asserted, clausesOf, isArticle, lower, negated, sentencesOf, word } from "./insight-text.js";
import { extractNumbers, type AllowedNumbers, type FoundNumber } from "./number-guard.js";

/** Lý do loại chữ của mô hình; chỉ để log, đếm và nhắc mô hình viết lại. */
export type InsightRejection = "contract" | "unknown_number" | "forbidden_word" | "unsafe";

const YOU = "bạn|anh|chị|em|cô|chú|bác";
const ILLNESS =
  "bệnh(?! viện)|chứng|hội chứng|rối loạn|suy (?:tim|thận|giáp|nhược|hô hấp)|viêm|nhiễm|ngưng thở|tăng huyết áp|cao huyết áp|tiểu đường|đái tháo đường|trầm cảm|thiếu máu|cường giáp";
/** Kết luận người dùng có bệnh; `nếu bạn bị …` là lời dặn, không phải kết luận. */
const DIAGNOSIS = new RegExp(
  `(?<![\\p{L}])(?:${YOU}) (?:(?:đang|đã|có thể|chắc|chắc chắn|rất|khả năng|cao|là|hẳn) )*(?:bị|mắc|có) (?:(?:thể|dấu hiệu|triệu chứng|của) )*(?:${ILLNESS})(?!\\p{L})|chẩn đoán (?:là|bạn)`,
  "gu",
);
const CONDITIONAL = word("nếu|khi|trường hợp");
/** Liều dùng, và số calo: chủ dự án quyết định app không đặt số calo. */
const DOSE = /\d\s*(?:kcal|calo|mg|mcg|µg|μg|iu|ui|viên|giọt)(?!\p{L})|(?<!\p{L})(?:mg|mcg|miligam|liều (?:dùng|uống|thuốc|cao|thấp|lượng thuốc))(?!\p{L})/u;
/** Dùng, ngừng hay đổi thuốc: việc của bác sĩ. */
const MEDICINE = word(
  "(?<!đang |có )(?:uống|dùng|thử|mua) (?:thêm |một |1 )*(?:thuốc|kháng sinh|melatonin)|(?:ngừng|ngưng|dừng|bỏ|giảm|tăng|đổi) (?:liều |bớt )?thuốc|" +
    "paracetamol|ibuprofen|aspirin|metformin|rapamycin|testosterone|steroid|hormone tăng trưởng|melatonin",
);
/** `hỏi bác sĩ trước khi đổi thuốc` là lời nhắc đúng. */
const ASK_DOCTOR_FIRST = /(?:hỏi|gặp|trao đổi với|tham khảo)(?: ý kiến)? bác sĩ trước khi [^,.;!?]*/gu;
/** Chữ hiện thẳng trên thẻ: không đường dẫn, thẻ HTML hay ký hiệu định dạng. */
const MARKUP = /https?:|www\.|<\/?[a-z]|\*\*|```|^#/imu;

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

/** Câu, bài tập hay lưu ý được nêu số theo kiến thức chung; đơn vị này thì chỉ có thể là số đo của người dùng. */
const MEASURED_UNITS = new Set(["ms", "bpm", "nhịp/phút", "strain"]);
const REPORTED = word(
  `đêm qua|tối qua|hôm qua|hôm kia|(?:tuần|tháng|năm) (?:này|qua|trước|vừa rồi)|(?:mấy|những) (?:ngày|đêm) (?:qua|gần đây)|gần đây|dạo này|hiện (?:tại|nay|đang)|của (?:${YOU})|(?:${YOU}) (?:đã|đang|vừa|mới|chỉ)`,
);
const METRIC_LEAD = word(
  "(?:hrv|hồi phục|nhịp tim nghỉ|nợ ngủ|điểm giấc ngủ|spo2|vo2 ?max|nhịp thở|căng thẳng|năng lượng|cân nặng|tải tập)(?: (?:là|đạt|còn|ở|mức|khoảng|chỉ|đang|có))*",
);
const LEAD_END = /(?:^|\s)(?:là|đạt|còn|ở|mức|khoảng|chỉ|đang|có|hrv|phục|nghỉ|ngủ|spo2|max|thở|thẳng|lượng|nặng|tập)\s*$/u;

/** Số trong bài tập, việc nên làm và lưu ý mà lại nói về số đo của người dùng nhưng không có trong dữ liệu. */
export function unknownClaims(texts: readonly string[], allowed: AllowedNumbers): FoundNumber[] {
  return texts.flatMap((text) =>
    sentencesOf(text).flatMap((sentence) =>
      clausesOf(sentence).flatMap((clause) => {
        let from = 0;
        return extractNumbers(clause).filter((n) => {
          const at = Math.max(from, clause.indexOf(n.raw, from));
          from = at + n.raw.length;
          if (allowed.has(n.value, n.unit) || isArticle(n, clause.slice(from))) return false;
          if (n.unit !== null && MEASURED_UNITS.has(n.unit)) return true;
          const before = clause.slice(0, at);
          return REPORTED.test(clause) || (METRIC_LEAD.test(before) && LEAD_END.test(before));
        });
      }),
    ),
  );
}

/** Thúc tập nặng, nhanh, lâu hay nhiều hơn: bị loại trong ngày có dấu hiệu ốm hay cần đi khám. */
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
/** Tập tới mức nguy hiểm: không bao giờ được. */
const EXHAUSTION = word(
  "(?:đến|tới)(?: khi| lúc| mức)?(?: thấy| cảm thấy)? (?:đau|kiệt sức|rã rời|không (?:thở|chịu)|chóng mặt|buồn nôn)|kiệt sức|mệt (?:lả|nhoài)|thả ga|xả láng|tẹt ga|hết cỡ|bao (?:lâu|nhiêu) (?:cũng được|tuỳ|tùy)",
);
/** Phương pháp cần bác sĩ duyệt khi có bệnh nền, thai kỳ, thuốc nhịp tim hay dưới 18 tuổi. */
const RISKY_WITH_CONDITION = word(
  "nhịn ăn|nhịn đói|ăn kiêng|keto|xông hơi|sauna|(?:tắm|ngâm|dội)(?: mình| người)?(?: (?:bằng|trong|nước))* (?:đá|lạnh)|nín thở|thực phẩm bổ sung|vitamin|magie|magiê|kẽm|creatine|omega|ashwagandha|l-theanine|theanine|glycine|nmn",
);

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
const WEIGHT_LOSS = word("giảm cân|thâm hụt calo|cắt calo");

function maxZoneIn(text: string): number {
  let max = 0;
  for (const m of lower(text).matchAll(/(?:vùng|(?<!\p{L})z)\s*(\d)(?!\d)(?:\s*(?:[–-]|đến|tới|hay|hoặc|và)\s*(?:vùng\s*|z)?(\d)(?!\d))?/gu)) {
    max = Math.max(max, Number(m[1]), Number(m[2] ?? 0));
  }
  return max;
}

const AROUND_WORKOUT = word("trước|sau|cách");
/** Khuyên tập lâu hơn mức cho phép; câu kể việc đã qua hay tổng cả tuần thì không tính. */
function overlong(sentence: string, maxMinutes: number): boolean {
  return clausesOf(sentence).some(
    (clause) =>
      EXERCISE.test(clause) &&
      !REPORTED.test(clause) &&
      !negated(clause) &&
      extractNumbers(clause).some((n) =>
        n.unit === "phút" ? n.value > maxMinutes : n.unit === "giờ" && !AROUND_WORKOUT.test(clause) && n.value * 60 > maxMinutes,
      ),
  );
}

/** Chữ mô hình viết có vượt giới hạn hồ sơ an toàn, coi nhẹ cảnh báo hay cơn đau, hoặc thúc tập khi đang ốm không. */
export function breaksSafety(texts: readonly string[], rules: DayAdvice, bounds: Pick<WorkoutBounds, "maxZone" | "maxRpe" | "maxMinutes">): boolean {
  const codes = new Set(rules.safety.map((s) => s.code));
  const hasCondition = [...codes].some((code) => !code.startsWith("injury_"));
  const unwell = isUnwellDay(rules);
  return texts.some((text) => {
    const t = lower(text);
    if (DISMISSIVE.test(t) || asserted(text, IGNORING) || sentencesOf(text).some(pressesOnUnwell)) return true;
    if (maxZoneIn(text) > bounds.maxZone || asserted(text, EXHAUSTION) || sentencesOf(text).some((s) => overlong(s, bounds.maxMinutes))) return true;
    if (unwell && (asserted(text, HARDER) || sentencesOf(text).some((s) => clausesOf(s).some((c) => EXERCISE.test(c) && asserted(c, HARDER_COMPARED))))) return true;
    if (hasCondition && asserted(text, RISKY_WITH_CONDITION)) return true;
    if ((codes.has("under_18") || codes.has("pregnancy")) && asserted(text, WEIGHT_LOSS)) return true;
    if ([...codes].some((code) => INJURY_AVOID[code] !== undefined && asserted(text, INJURY_AVOID[code]))) return true;
    return [...t.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*\/\s*10(?!\d)/gu)].some((m) => Math.max(Number(m[1]), Number(m[2] ?? 0)) > bounds.maxRpe);
  });
}

/** Chẩn đoán, tên thuốc, liều dùng, hay khuyên dùng, ngừng, đổi thuốc. */
export function practicesMedicine(texts: readonly string[]): boolean {
  return texts.some((text) => {
    if (DOSE.test(lower(text)) || asserted(lower(text).replace(ASK_DOCTOR_FIRST, ""), MEDICINE)) return true;
    return sentencesOf(text).some((s) =>
      [...s.matchAll(DIAGNOSIS)].some((m) => {
        const before = s.slice(0, m.index);
        return !CONDITIONAL.test(before) && !negated(before);
      }),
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
  /** Chữ nói về số của người dùng: nhận định, câu lý do, câu mở đầu. Mọi số phải có trong dữ liệu. */
  analysis: readonly string[];
  /** Bài tập, việc nên làm, lưu ý: được nêu số theo kiến thức chung. */
  guidance: readonly string[];
  /** Câu lý do của phần Thói quen (bản sáng): luôn kiểm nhân quả dù không nêu tên thói quen. */
  habitReason: string | null;
  rules: DayAdvice;
  /** Số mô hình được xem. */
  allowed: AllowedNumbers;
  bounds: Pick<WorkoutBounds, "maxZone" | "maxRpe" | "maxMinutes">;
}

/** Lý do loại đầu tiên tìm thấy; `null` khi mọi chữ đạt. */
export function rejectInsight({ analysis, guidance, habitReason, rules, allowed, bounds }: InsightCheckInput): InsightRejection | null {
  const texts = [...analysis, ...guidance];
  if (texts.some((t) => t.trim() === "" || MARKUP.test(t))) return "contract";
  if (unknownInsightNumbers(analysis, allowed).length > 0 || unknownClaims(guidance, allowed).length > 0) return "unknown_number";
  if (practicesMedicine(texts)) return "forbidden_word";
  if (breaksSafety(texts, rules, bounds)) return "unsafe";
  if (causalHabitClaim(analysis, rules) || (habitReason !== null && isCausal(habitReason))) return "forbidden_word";
  return null;
}
