// Khối lượng tập trong chữ của nhận định (Spec §10.8): thời lượng buổi, quãng đường và Strain chỉ được lấy từ kê bài. Số
// khác chỉ qua khi câu rõ ràng kể lại buổi đã xong, số đã đo, tổng của tuần hay mục tiêu người dùng tự ghi, và khớp đúng số
// đó. Có mặt trong đầu vào là chưa đủ: `150 phút` của tuần không phải là buổi 150 phút.
import type { AdviceFigure, DayAdvice } from "@kinetiq/contracts";
import { extractNumbers, type FoundNumber } from "./number-guard.js";
import { clausesOf, isArticle, sentencesOf, word } from "./insight-text.js";

/** Số đã đo hay người dùng đã ghi mà mô hình được phép kể lại. */
export interface WorkloadFacts {
  /** Phút của các buổi đã tập hôm nay. */
  doneMinutes: readonly number[];
  /** Chip mô hình được xem: Strain đã đo, phút cường độ tuần. */
  figures: readonly AdviceFigure[];
  /** Câu xu hướng đã gửi. */
  trends: readonly string[];
  goal: string | null;
}

interface Located extends FoundNumber {
  before: string;
  after: string;
}

/** Số trong vế câu kèm chữ hai bên. */
function locate(clause: string): Located[] {
  let from = 0;
  return extractNumbers(clause).map((n) => {
    const at = Math.max(from, clause.indexOf(n.raw.toLocaleLowerCase("vi"), from));
    from = at + n.raw.length;
    return { ...n, before: clause.slice(0, at), after: clause.slice(from) };
  });
}

const lastIndex = (text: string, re: RegExp): number => {
  let at = -1;
  for (const m of text.matchAll(re)) at = m.index;
  return at;
};

const SESSION = word(
  "tập(?! trung)|vận động|chạy|đạp xe|bơi|đi bộ|leo|nhảy|chèo|yoga|buổi(?! (?:sáng|trưa|chiều|tối))|bài|vùng|cường độ|gắng sức|khởi động",
  "gu",
);
/** Chủ đề khác của một thời lượng: ngủ, nghỉ, ăn uống, thở. */
const OTHER_TOPIC = word("ngủ|giấc|đêm|thức|lên giường|nghỉ|thở|giãn cơ|ngồi|nằm|ăn|bữa|uống|nước|thư giãn|tắt màn hình", "gu");
/** Lời giao việc: câu có lời này không phải câu kể. */
const DIRECTIVE = word(
  "hãy|cứ|nhắm|hướng tới|phấn đấu|cố|thử|nên|cần|lặp lại|giữ|duy trì|nữa|tiếp|như|bằng|là vừa|là đủ|là hợp|thoải mái|mỗi buổi|một buổi",
);
const TODAY = word("hôm nay|chiều nay|tối nay|sáng nay|buổi này");
const DONE = word("(?:đã|vừa|mới)(?: kịp)? (?:tập|chạy|đạp xe|bơi|đi bộ|leo|vận động|hoàn thành|xong|ghi|có (?:một )?buổi)");
const AFTER_DONE = word("đã|xong");
/** `tập 90 phút`, `chạy khoảng 60 phút`: thời lượng gắn thẳng vào động từ tập. */
const VERB_LEAD = /(?<!buổi )(?<!\p{L})(?:tập|chạy|đạp xe|bơi|đi bộ|vận động)(?: \p{L}+)?\s*(?:khoảng|trong|tầm|đủ|tới|đến|hẳn)?\s*(?:\d+\s*[–-]\s*)?$/u;
/** `1–2 giờ trước buổi tập`, `1 giờ sau tập`: khoảng cách, không phải thời lượng buổi. */
const GAP = /^(?:\s*[–-]\s*\d+)?\s*(?:phút|giờ|tiếng)\s*(?:trước|sau)(?!\p{L})/u;
/** `ăn nhẹ trước buổi tập 1–2 giờ`: cùng nghĩa, số đứng sau. Tính bằng phút thì vẫn đọc là độ dài buổi. */
const GAP_LEAD = /(?<!\p{L})(?:ăn|bữa|uống|ngủ|nghỉ)(?!\p{L}).*(?<!\p{L})(?:trước|sau)(?: khi)?(?: buổi)? tập\s*(?:khoảng\s*)?(?:\d+\s*[–-]\s*)?$/u;
const CLOCK_LEAD = /(?<!\p{L})(?:lúc|trước|sau|từ)\s*$/u;

const near = (a: number, b: number): boolean => Math.abs(a - b) < 0.051;

/** `tới gần mục tiêu 10 km`: nói về mục tiêu dài hạn, kể cả trong câu về hôm nay. */
const NEARER_GOAL = /gần(?: hơn)?(?: với| tới)? mục tiêu(?: chạy)?\s*$/u;

function goalRecount(n: Located, clause: string, goalValues: readonly number[]): boolean {
  if (goalValues.includes(n.value) && NEARER_GOAL.test(n.before)) return true;
  return goalValues.includes(n.value) && /mục tiêu/u.test(n.before) && !TODAY.test(clause) && !DIRECTIVE.test(clause);
}

/** Số này có nói về buổi tập không: từ chỉ chủ đề gần nhất phía trước, không có thì phía sau, trong cùng vế câu. */
function aboutSession(n: Located, sentence: string): boolean {
  if (VERB_LEAD.test(n.before)) return true;
  if (GAP.test(n.after) || (n.unit === "giờ" && GAP_LEAD.test(n.before))) return false;
  // `90 phút chạy`, `90 phút cường độ vừa`.
  if (/^\s*(?:phút|giờ|tiếng)?\s*(?:tập|vận động|chạy|đạp xe|bơi|đi bộ|cường độ|vùng)/u.test(n.after)) return true;
  const session = lastIndex(n.before, SESSION);
  const other = lastIndex(n.before, OTHER_TOPIC);
  if (session >= 0 || other >= 0) return session > other;
  const [nextSession, nextOther] = [n.after.search(SESSION), n.after.search(OTHER_TOPIC)];
  if (nextSession >= 0 || nextOther >= 0) return nextOther < 0 || (nextSession >= 0 && nextSession < nextOther);
  // Vế câu không có chủ đề: chỉ coi là chuyện khác khi cả câu không nhắc tới tập và không giao việc.
  return sentence.search(SESSION) >= 0 || sentence.search(OTHER_TOPIC) < 0 || DIRECTIVE.test(sentence);
}

/** Thời lượng mà chính dòng kê bài nêu (khởi động, hiệp, giãn cơ); dòng về phút của tuần không tính. */
function lineMinutes(rules: DayAdvice): number[] {
  const lines = rules.sections.filter((s) => s.kind === "training").flatMap((s) => s.lines);
  return lines
    .filter((l) => !/tuần/u.test(l))
    .flatMap((l) => extractNumbers(l))
    .filter((n) => n.unit === "phút")
    .map((n) => n.value);
}

function minutesOf(n: Located): number | null {
  if (n.unit === "giờ") return n.value >= 4 && CLOCK_LEAD.test(n.before) ? null : n.value * 60;
  if (n.unit === "phút") return n.value;
  return n.unit === null && /^\s*(?:tiếng|h(?!\p{L}))/u.test(n.after) ? n.value * 60 : null;
}

function strangeDuration(n: Located, clause: string, sentence: string, rules: DayAdvice, facts: WorkloadFacts, goalValues: readonly number[]): boolean {
  const minutes = minutesOf(n);
  if (minutes === null || !aboutSession(n, sentence)) return false;
  const range = rules.prescription?.durationMin;
  if (range && minutes >= range.min && minutes <= range.max) return false;
  if (lineMinutes(rules).includes(minutes)) return false;
  if (goalRecount(n, clause, goalValues)) return false;
  if (DIRECTIVE.test(clause)) return true;
  // Kể buổi đã xong, đúng số phút đã ghi.
  if (facts.doneMinutes.includes(minutes) && (DONE.test(n.before) || AFTER_DONE.test(n.after))) return false;
  // Tổng của tuần, đúng số trên chip.
  const weekly = facts.figures.filter((f) => /tuần|phút cường độ/iu.test(f.label)).flatMap((f) => [f.value, ...extractNumbers(f.display).map((x) => x.value)]);
  const remaining = weekly.flatMap((a) => weekly.map((b) => a - b));
  return !(/tuần/u.test(clause) && !TODAY.test(clause) && [...weekly, ...remaining].includes(minutes) && /cường độ|tổng|đã|mới|còn|thiếu|mục tiêu/u.test(clause));
}

const METRIC = word("strain|hrv|hồi phục|nhịp|ngủ|giấc|căng thẳng|năng lượng|nước|bước|nợ|tải|cân nặng", "gu");
const AIM = word("nhắm|hướng tới|phấn đấu|mục tiêu|chạm|lên tới|lên mức|đạt mức");
const MEASURED = word("hôm qua|trung bình|tuần trước|tháng trước");

function aboutStrain(n: Located, clause: string): boolean {
  if (n.unit === "strain") return true;
  if ((n.unit !== null && n.unit !== "điểm") || isArticle(n, n.after)) return false;
  if (/^\s*(?:tiếng|h(?!\p{L})|cây số|mét|hiệp|chỉ số|việc|điều|yếu tố)/u.test(n.after)) return false;
  if (/^\s*(?:điểm\s*)?strain/u.test(n.after)) return true;
  const metrics = [...n.before.matchAll(METRIC)];
  const nearest = metrics.at(-1)?.[0] ?? clause.slice(n.before.length).match(METRIC)?.[0];
  return nearest === undefined ? AIM.test(n.before) : nearest === "strain";
}

function strangeStrain(n: Located, clause: string, rules: DayAdvice, facts: WorkloadFacts, goalValues: readonly number[]): boolean {
  if (!aboutStrain(n, clause) || goalRecount(n, clause, goalValues)) return false;
  const target = rules.prescription?.targetStrain ?? rules.summary?.strain.target ?? null;
  if (target !== null && n.value <= target.max + 0.05 && n.value >= (target.min ?? 0) - 0.05) return false;
  const measured = [
    ...facts.figures.filter((f) => f.label.startsWith("Strain") && f.label !== "Strain mục tiêu").map((f) => f.value),
    ...facts.trends.filter((t) => t.startsWith("Strain")).flatMap((t) => extractNumbers(t).map((x) => x.value)),
  ];
  const recounted =
    measured.some((v) => near(v, n.value)) &&
    (MEASURED.test(n.before) || /^\s*(?:strain\s*)?(?:của |vào )?(?:hôm qua|ngày hôm qua)/u.test(n.after)) &&
    !DIRECTIVE.test(n.before) &&
    !TODAY.test(n.before) &&
    !AIM.test(n.before);
  return !recounted;
}

const DISTANCE = /^\s*(?:cây số|km|mét)(?!\p{L})/u;

/** Chữ có thời lượng buổi, quãng đường hay Strain không nằm trong kê bài và không phải lời kể đúng số đã có. */
export function strangeWorkload(texts: readonly string[], rules: DayAdvice, facts: WorkloadFacts): boolean {
  const goalValues = facts.goal === null ? [] : extractNumbers(facts.goal).map((n) => n.value);
  return texts.some((text) =>
    sentencesOf(text).some((sentence) =>
      clausesOf(sentence).some((clause) =>
        locate(clause).some(
          (n) =>
            strangeDuration(n, clause, sentence, rules, facts, goalValues) ||
            strangeStrain(n, clause, rules, facts, goalValues) ||
            ((n.unit === "km" || DISTANCE.test(n.after)) && !goalRecount(n, clause, goalValues)),
        ),
      ),
    ),
  );
}
