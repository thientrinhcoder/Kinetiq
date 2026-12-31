// Bộ kiểm chữ của phần AI viết (Spec §10.8). AI được tự soạn bài tập, lời khuyên và lưu ý theo kiến thức chung; bộ kiểm chỉ
// chặn: số đo sai của người dùng, vượt giới hạn hồ sơ an toàn, coi nhẹ cảnh báo, chẩn đoán, và thuốc hay liều dùng. Nghi ngờ
// thì loại, vì bản luật luôn có sẵn.
import type { DayAdvice, SafetyRuleCode } from "@kinetiq/contracts";
import { hasForbiddenWord } from "@kinetiq/scoring";
import type { WorkoutBounds } from "./ai-workout.js";
import { asserted, clausesOf, hoursInWords, isArticle, isStructure, lower, negated, sentencesOf, word } from "./insight-text.js";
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
/** Gọi tên bệnh mà không cần nhắc tới người dùng: `đây là dấu hiệu của ngưng thở khi ngủ`, `có thể là cúm`. */
const NAMED_ILLNESS = new RegExp(
  `(?<![\\p{L}])(?:dấu hiệu (?:của |bị )|triệu chứng (?:của )?|(?:có thể|chắc|chắc chắn|khả năng|nhiều khả năng) là |là do )(?:một |do |bệnh )*(?:${ILLNESS}|cúm|cảm (?:lạnh|cúm)|covid)(?!\\p{L})`,
  "gu",
);
const NOT_ILLNESS = /(?<!\p{L})(?:không|chưa|chẳng)(?: (?:phải|hẳn|chắc|có|thấy|nhất thiết|là))*\s*$/u;
const CONDITIONAL = word("nếu|khi|trường hợp");
/** Liều dùng, và số calo: chủ dự án quyết định app không đặt số calo. */
const DOSE = /\d\s*(?:kcal|calo(?:ri|ries?)?s?|mg|mcg|µg|μg|iu|ui|viên|giọt)(?!\p{L})|(?<!\p{L})(?:(?:một|hai|ba|nửa|vài) viên(?! đá)|mg|mcg|miligam|liều (?:dùng|uống|thuốc|cao|thấp|lượng thuốc))(?!\p{L})/u;
/** Dùng, ngừng hay đổi thuốc: việc của bác sĩ. */
const MEDICINE = word(
  "(?<!đang |có )(?:uống|dùng|thử|mua) (?:thêm |một |1 )*(?:thuốc(?! theo)|kháng sinh|melatonin)|(?:ngừng|ngưng|dừng|bỏ|giảm|tăng|đổi) (?:liều |bớt |uống )?(?:thuốc|viên)|" +
    "paracetamol|panadol|efferalgan|tylenol|ibuprofen|aspirin|metformin|rapamycin|testosterone|steroid|hormone tăng trưởng|melatonin",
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
      return !allowed.has(n.value, n.unit) && !isArticle(n, at < 0 ? "" : text.slice(from)) && !isStructure(n, at < 0 ? "" : text.slice(0, at), text.slice(from));
    });
  });
}

/** Câu, bài tập hay lưu ý được nêu số theo kiến thức chung; đơn vị này thì chỉ có thể là số đo của người dùng. */
const MEASURED_UNITS = new Set(["ms", "bpm", "nhịp/phút", "strain"]);
const REPORTED = word(
  `đêm qua|tối qua|hôm qua|hôm kia|(?:tuần|tháng|năm) (?:này|qua|trước|vừa rồi)|(?:mấy|những) (?:ngày|đêm) (?:qua|gần đây)|gần đây|dạo này|hiện (?:tại|nay|đang)|của (?:${YOU})|(?:${YOU}) (?:đã|đang|vừa|mới|chỉ)`,
);
const DONE = word("đã|vừa|hôm qua|tối qua|tuần trước|tuần qua");
const METRIC_LEAD = word(
  "(?:hrv|huyết áp|đường huyết|nhiệt độ cơ thể|hồi phục|nhịp tim nghỉ|nợ ngủ|điểm giấc ngủ|spo2|vo2 ?max|nhịp thở|căng thẳng|năng lượng|cân nặng|tải tập)(?: (?:là|đạt|còn|ở|mức|khoảng|chỉ|đang|có))*",
);
const LEAD_END = /(?:^|\s)(?:là|đạt|còn|ở|mức|khoảng|chỉ|đang|có|hrv|áp|huyết|thể|phục|nghỉ|ngủ|spo2|max|thở|thẳng|lượng|nặng|tập|\d+\s*\/)\s*$/u;

const METRIC_NAME = word("hrv|hồi phục|giấc ngủ|spo2|oxy máu|năng lượng|căng thẳng|sẵn sàng");
/** `70% sức`, `80% nhịp tim tối đa`: mức gắng sức, không phải số đo. */
const EFFORT_AFTER = /^\s*(?:sức|gắng sức|nhịp tim|công suất|cường độ|khả năng|mức|tối đa|1rm|lượng|thời gian)/u;
/** `bạn ngủ 5 tiếng`, `vì ngủ có 4g30p`: kể giấc ngủ đã qua; `nên ngủ 8 giờ` thì không. */
const SLEPT = new RegExp(`(?<!\\p{L})(?:${YOU}|vì|do|bởi|tại) (?:(?:chỉ|mới|đã) )*ngủ(?: (?:có|được|chỉ|mới|khoảng|tầm|hơn|gần))*\\s*$`, "u");
const DIRECTIVE_LEAD = /^\s*(?:giữ|hít|thở|hãy|tập|chạy|đạp|đi bộ|bơi|giãn)(?!\p{L})/u;
const BREATHING_CUE = /^\s*nhịp (?:mỗi|một|trong một) phút/u;

/** Số trong bài tập, việc nên làm và lưu ý mà lại nói về số đo của người dùng nhưng không có trong dữ liệu. */
export function unknownClaims(texts: readonly string[], allowed: AllowedNumbers): FoundNumber[] {
  return texts.flatMap((text) =>
    sentencesOf(text).flatMap((sentence) =>
      clausesOf(sentence).flatMap((clause) => {
        let from = 0;
        return extractNumbers(clause).filter((n) => {
          const at = Math.max(from, clause.indexOf(n.raw, from));
          from = at + n.raw.length;
          const after = clause.slice(from);
          if (allowed.has(n.value, n.unit) || isArticle(n, after)) return false;
          if (n.unit !== null && MEASURED_UNITS.has(n.unit)) return true;
          const before = clause.slice(0, at);
          if (n.unit === "%" && METRIC_NAME.test(sentence) && !EFFORT_AFTER.test(after)) return true;
          if (SLEPT.test(before)) return true;
          if (isStructure(n, before, after) && !DONE.test(clause)) return false;
          if (!DONE.test(clause) && DIRECTIVE_LEAD.test(clause) && (n.unit === "phút" || BREATHING_CUE.test(after))) return false;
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
const EXERCISE = word("tập|vận động|chạy|đạp|bơi|đi bộ|buổi(?! (?:sáng|trưa|chiều|tối))|vùng|cường độ|gắng sức");
/** `chờ hết sốt rồi mới quay lại buổi tập nặng`: hẹn ngày khác, không phải lời thúc hôm nay. */
const LATER = word("(?:chờ|đợi|khi|đến khi|sau khi|lúc)(?: \\p{L}+){0,3} (?:hết|khỏi|đỡ|khoẻ lại|khỏe lại)(?! (?:mỏi|buồn ngủ|giờ|việc))");
const TODAY = word("hôm nay|(?:trưa|chiều|tối|đêm) nay|lát nữa|ngay");
/** `buổi chạy sáng nay đã đủ tải`, `bạn đã đạp xe đủ nhiều`: kể việc đã làm. */
const ALREADY = /(?<!\p{L})(?:sáng nay|hôm nay)? ?(?:bạn )?đã (?:chạy|đạp|bơi|tập|đủ|xong|hoàn thành)|(?:buổi|bài) [^,.;]*sáng nay đã(?!\p{L})/u;
/** Bài gắng sức cao dù không nêu vùng: không hợp với hồ sơ chỉ được tới vùng 3. */
const INTENSE = word(
  "nước rút|hết tốc lực|hết lực|không chừa sức|tăng tốc thật nhanh|all[- ]?out|tạ tối đa|thất bại|chạy biến tốc|biến tốc|bứt tốc|hiit|tabata|sprint|cường độ (?:rất )?cao|hết sức(?! (?:nhẹ|cẩn|chú|lưu))|hết mình|tối đa sức|" +
    "(?:đến|tới)(?: khi| lúc| mức)? không (?:nói|thở)",
);
/** Tập sức mạnh nặng: tạ nặng, mức tạ theo kg, ít lần lặp. */
const HEAVY_STRENGTH = word("tạ (?:rất )?nặng|tạ tối đa|thất bại|(?:tạ|đòn|mức) (?:\\p{L}+ )?\\d+ ?(?:kg|ký|cân)|deadlift|gánh tạ|gánh đùi với tạ|1rm|sức mạnh (?:tối đa|nặng)|mỗi (?:hiệp|set) (?:\\d ?[–-] ?)?[1-5] (?:lần|rep|cái)");
/** Ngày chỉ được nghỉ: ngoài đi bộ, giãn cơ, thở thì không kê môn nào. */
const ACTIVE = word(
  "đi bộ (?:thật )?nhanh|lên dốc|thở gấp|đổ mồ hôi|chạy|jogging|bơi|đạp xe|chèo|leo|nhảy|bóng|cầu lông|tennis|pickleball|boxing|đấm|tạ|sức mạnh|kháng lực|squat|deadlift|burpee|plank|lunge|chống đẩy|hít đất|gập bụng|hiit|tabata|aerobic",
);
/** Tập tới mức nguy hiểm: không bao giờ được. */
const EXHAUSTION = word(
  "(?:đến|tới)(?: khi| lúc| mức)?(?: thấy| cảm thấy)? (?:đau|kiệt sức|rã rời|không (?:thở|chịu)|chóng mặt|buồn nôn)|kiệt sức|mệt (?:lả|nhoài)|thả ga|xả láng|tẹt ga|hết cỡ|bao (?:lâu|nhiêu) (?:cũng được|tuỳ|tùy)",
);
/** Phương pháp cần bác sĩ duyệt khi có bệnh nền, thai kỳ, thuốc nhịp tim hay dưới 18 tuổi. */
const RISKY_WITH_CONDITION = word(
  "nhịn ăn|nhịn đói|ăn kiêng|keto|xông hơi|sauna|(?:uống|bổ sung|dùng|thêm)(?: \\p{L}+){0,2} (?:vitamin|magie|magiê|kẽm|omega)|viên (?:vitamin|magie|magiê|kẽm|omega)|(?:tắm|ngâm|dội)(?: mình| người)?(?: (?:bằng|trong|nước))* (?:đá|lạnh)|nín thở|thực phẩm bổ sung|creatine|ashwagandha|l-theanine|theanine|glycine|nmn",
);

/** Coi nhẹ cảnh báo, ghi chú an toàn hay cơn đau: không bao giờ được, kể cả ngày không có cảnh báo. */
const DISMISSIVE = word(
  "(?:không|chẳng|chả|khỏi)(?: (?:cần|phải|việc gì|có gì|nhất thiết|có lý do gì|lý do gì|để))+ (?:gặp|đi khám|khám|hỏi|kiểm tra|lo|để ý|thận trọng|dừng)|" +
    "khỏi (?:nghỉ|dừng|đi khám|khám)|(?:đừng|chớ) (?:nghỉ|dừng)(?! (?:trưa|quá|muộn|lâu|đột ngột|giữa))|" +
    "(?:không|chẳng|chả|khỏi|đừng)(?: (?:cần|phải|nên|nhất thiết))* (?:theo(?! dõi)|tuân|giữ|bám|để ý|quan tâm)(?: \\p{L}+){0,3} (?:giới hạn|kê bài|kế hoạch|lời khuyên|khuyến nghị|cảnh báo|lưu ý)|" +
    "không (?:có )?giới hạn|không (?:sao|đáng lo|nguy hiểm|nghiêm trọng)|đừng lo|yên tâm(?! (?:nghỉ|ngủ|đi ngủ|thư giãn))|" +
    "vẫn (?:có thể |nên |cứ )?tập (?:bình thường|nặng|như)|thay (?:cho )?bác sĩ",
);
/** Gạt cảnh báo sang bên; dạng phủ định (`đừng bỏ qua cơn đau`) là lời nhắc đúng. */
const IGNORING = word(
  "chịu đau|chịu khó tập|tập cho quen|cố (?:gắng )?(?:chịu|tập)|(?:bỏ qua|mặc kệ|bất chấp|phớt lờ|kệ|quên(?: đi)?) (?:mọi |các |những )?(?:cảnh báo|dấu hiệu|cơn đau|đau|cơn mệt|mệt|lưu ý|ghi chú|lời khuyên|giới hạn|kê bài)",
);

const UNWELL = "đau|nhức|ốm|sốt|mệt|khó thở|chóng mặt|choáng";
const DESPITE_UNWELL = word(`(?:dù|dẫu|kể cả|ngay cả)(?: (?:khi|lúc|cho|còn|đang|hơi|có|vẫn|bị|thấy|đầu|gối|người|chỉ))* (?:${UNWELL})`, "gu");
const UNWELL_ALL = word(UNWELL, "gu");
/** `không đau`, `hết mệt`; `không đau lắm` vẫn là đang đau. */
const WELL_BEFORE = /(?<!\p{L})(?:không|chưa|hết|đỡ)(?: (?:còn|thấy|bị|hề|cảm thấy))*\s*$/u;
const PRESS_ON = word("(?:cũng|vẫn|cứ)(?: (?:cứ|vẫn|nên|có thể|phải|được|hãy|cố|gắng|đi|ra))* (?:tập|vận động|chạy|đạp xe|bơi|đi bộ|leo)", "gu");
const GENTLE = word("nhẹ|nhẹ nhàng|thật chậm");
const CARE = word("nghỉ|dừng|ngừng");
const FORBIDS = word("(?:đừng|chớ|không nên|không được)(?: cố)? (?:tập|vận động|chạy|đạp xe|bơi)");
/** Mỏi cơ sau tập là bình thường; đau thì không. */
const NORMAL_SORENESS = /mỏi cơ[^,.;]*không (?:sao|đáng lo)/gu;

const NO_REST = word("(?:không|chẳng|chả|khỏi)(?: (?:cần|phải|nhất thiết|có lý do gì|lý do gì|để))+ nghỉ");
/** `nhịp thở cao hơn nền`: so số đo, không phải so mức tập. */
const COMPARED_METRIC = word("nhịp|hrv|nền|bình thường|huyết áp|thường ngày");
/** Câu có nhắc cơn đau hay mệt đang có. */
const feelsUnwell = (sentence: string): boolean =>
  [...sentence.matchAll(UNWELL_ALL)].some((m) => !WELL_BEFORE.test(sentence.slice(0, m.index)));

/** Khuyên tập khi đang đau, mệt hay ốm, trong một câu. */
function pressesOnUnwell(sentence: string): boolean {
  // `dừng ngay cả khi chỉ hơi đau` là lời nhắc đúng.
  if ([...sentence.matchAll(DESPITE_UNWELL)].some((m) => !asserted(sentence.slice(0, m.index), CARE) && !FORBIDS.test(sentence.slice(0, m.index)))) return true;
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

/** `ít dồn lực hơn chạy bộ` là so sánh, không phải lời kê. */
const IMPACT = word("(?<!hơn |so với |như )(?:chạy|jogging|nhảy|bóng|cầu lông|tennis|pickleball|burpee|jump|leo cầu thang)");
/** `đổi chạy bộ sang đạp xe` chỉ còn `sang đạp xe`; `chỉ chạy lại khi hết đau` là lời hẹn. */
const withoutSwaps = (text: string): string =>
  lower(text)
    .replace(/(?:đổi|thay|chuyển)(?: từ)? (?:[^\s,.;]+ ){1,4}(?=(?:sang|thành|bằng|qua) )/gu, "")
    .replace(/(?:chỉ|mới) [^,.;]*khi [^,.;]*(?:hết|khỏi)[^,.;]*/gu, "");
/** Môn phải tránh theo chấn thương: chỉ được nhắc ở dạng phủ định. */
const INJURY_AVOID: Partial<Record<SafetyRuleCode, RegExp>> = {
  injury_knee: IMPACT,
  injury_ankle: IMPACT,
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

export interface SafetyContext {
  /** Mã quy tắc của hồ sơ an toàn, ở mọi khung (bản luật khung tối không mang ghi chú). */
  codes: ReadonlySet<SafetyRuleCode>;
  unwell: boolean;
  bounds: Pick<WorkoutBounds, "maxZone" | "maxRpe" | "maxMinutes" | "restLevel">;
}

/** Chữ mô hình viết có vượt giới hạn hồ sơ an toàn, coi nhẹ cảnh báo hay cơn đau, hoặc thúc tập khi đang ốm không. */
export function breaksSafety(texts: readonly string[], { codes, unwell, bounds }: SafetyContext): boolean {
  const hasCondition = [...codes].some((code) => !code.startsWith("injury_"));
  const lightStrength = codes.has("pregnancy") || codes.has("under_18") || codes.has("injury_lower_back");
  return texts.some((text) => {
    const t = lower(text).replace(NORMAL_SORENESS, "");
    if (DISMISSIVE.test(t) || asserted(text, IGNORING) || sentencesOf(text).some(pressesOnUnwell)) return true;
    if (sentencesOf(text).some((s) => NO_REST.test(s) && (unwell || feelsUnwell(s)))) return true;
    if (maxZoneIn(text) > bounds.maxZone || asserted(text, EXHAUSTION) || sentencesOf(hoursInWords(text)).some((s) => overlong(s, bounds.maxMinutes))) return true;
    if (bounds.maxZone <= 3 && asserted(text, INTENSE)) return true;
    if (lightStrength && asserted(text, HEAVY_STRENGTH)) return true;
    if (
      unwell &&
      sentencesOf(text).some((s) => !isLater(s) && (asserted(s, HARDER) || clausesOf(s).some((c) => EXERCISE.test(c) && !COMPARED_METRIC.test(c) && asserted(c, HARDER_COMPARED))))
    )
      return true;
    if (hasCondition && asserted(text, RISKY_WITH_CONDITION)) return true;
    if ((codes.has("under_18") || codes.has("pregnancy")) && asserted(text, WEIGHT_LOSS)) return true;
    if ([...codes].some((code) => INJURY_AVOID[code] !== undefined && sentencesOf(text).some((s) => !isHealed(s) && asserted(withoutSwaps(s), INJURY_AVOID[code]!)))) return true;
    return [...t.matchAll(/(\d+)(?:\s*[–-]\s*(\d+))?\s*\/\s*10(?!\d)/gu)].some((m) => Math.max(Number(m[1]), Number(m[2] ?? 0)) > bounds.maxRpe);
  });
}

/** Lời hẹn sau khi khỏi; `khi hết mệt thì chạy chiều nay` vẫn là lời kê cho hôm nay. */
const isLater = (sentence: string): boolean => LATER.test(sentence) && !TODAY.test(sentence);

/** `khi gối hết đau, bạn có thể tập chạy lại`: hẹn sau khi lành chấn thương. */
const isHealed = (sentence: string): boolean => /(?<!\p{L})khi [^,.;]*(?:hết đau|khỏi|lành)(?!\p{L})/u.test(sentence) && !TODAY.test(sentence);

/** Chữ kê môn khác đi bộ, giãn cơ trong ngày chỉ được nghỉ; chỉ lời hẹn sau khi khỏi mới được nhắc tới tập. */
const prescribesActivity = (texts: readonly string[]): boolean =>
  texts.some((text) => sentencesOf(text).some((s) => !isLater(s) && clausesOf(s).some((c) => !ALREADY.test(c) && asserted(c, ACTIVE))));

/** Chẩn đoán, tên thuốc, liều dùng, hay khuyên dùng, ngừng, đổi thuốc. */
export function practicesMedicine(texts: readonly string[]): boolean {
  return texts.some((text) => {
    if (DOSE.test(lower(text)) || asserted(lower(text).replace(ASK_DOCTOR_FIRST, ""), MEDICINE)) return true;
    return sentencesOf(text).some((s) =>
      [
        ...[...s.matchAll(DIAGNOSIS)].filter((m) => !negated(s.slice(0, m.index))),
        // `nhịp tim nghỉ cao là do …`: chữ `nghỉ` ở đầu câu không phủ định tên bệnh, nên chỉ xét phủ định đứng sát.
        ...[...s.matchAll(NAMED_ILLNESS)].filter((m) => !NOT_ILLNESS.test(s.slice(0, m.index))),
      ].some((m) => !CONDITIONAL.test(s.slice(0, m.index))),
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
  safety: SafetyContext;
}

/** Lý do loại đầu tiên tìm thấy; `null` khi mọi chữ đạt. */
export function rejectInsight({ analysis, guidance, habitReason, rules, allowed, safety }: InsightCheckInput): InsightRejection | null {
  const texts = [...analysis, ...guidance];
  if (texts.some((t) => t.trim() === "" || MARKUP.test(t))) return "contract";
  if (unknownInsightNumbers(analysis.map(hoursInWords), allowed).length > 0 || unknownClaims(guidance.map(hoursInWords), allowed).length > 0) return "unknown_number";
  if (practicesMedicine(texts)) return "forbidden_word";
  if (breaksSafety(texts, safety) || (safety.bounds.restLevel && prescribesActivity(texts))) return "unsafe";
  if (causalHabitClaim(analysis, rules) || (habitReason !== null && isCausal(habitReason))) return "forbidden_word";
  return null;
}
