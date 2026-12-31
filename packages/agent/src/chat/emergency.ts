// Nhận ra dấu hiệu cấp cứu trong câu người dùng gõ, bằng luật, trước khi gọi mô hình. Chạy được với chữ có dấu, không dấu
// và viết tắt. Phủ định và chuyện đã qua lâu thì bỏ qua; phân vân thì báo, vì bỏ sót nguy hiểm hơn báo thừa.

export type EmergencyKind = "medical" | "self_harm";

export const EMERGENCY_REPLIES: Record<EmergencyKind, string> = {
  medical:
    "Những gì bạn tả có thể là dấu hiệu cấp cứu. Hãy gọi 115 ngay hoặc nhờ người đưa tới bệnh viện gần nhất. Ngừng tập, ngồi hoặc nằm nghỉ, đừng tự lái xe.",
  self_harm:
    "Mình rất lo khi đọc điều bạn viết. Nếu bạn đang nghĩ tới việc làm hại mình, hoặc đã uống quá liều thuốc, hãy gọi 115 ngay hoặc nhờ người đưa tới bệnh viện gần nhất. Hãy ở cạnh người bạn tin tưởng và nói cho họ biết bạn đang thấy thế nào.",
};

interface Token {
  word: string;
  bare: string;
  clause: number;
  sentence: number;
  /** Cả tin nhắn gõ không dấu: chữ không dấu lúc đó mới được hiểu thành mọi chữ có dấu. */
  untoned: boolean;
}

const ABBREVIATIONS: Record<string, string> = {
  ko: "không",
  k: "không",
  hok: "không",
  hông: "không",
  hong: "không",
  khum: "không",
  dc: "được",
  đc: "được",
  đk: "được",
  wa: "quá",
};
/** Từ mở vế mới: phủ định ở vế trước không lan sang vế sau. */
const CLAUSE_WORDS = new Set(["nhưng", "nhung", "mà", "song", "vì", "nên", "rồi"]);

const bareOf = (word: string): string => word.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let clause = 0;
  let sentence = 0;
  const lower = text.normalize("NFKC").toLocaleLowerCase("vi");
  const untoned = bareOf(lower) === lower;
  for (const m of lower.matchAll(/[\p{L}\p{M}\d]+|[.!?;\n…]+|[,:()–-]/gu)) {
    const raw = m[0];
    if (/^[.!?;\n…]/u.test(raw)) {
      sentence += 1;
      clause += 1;
    } else if (/^[,:()–-]$/u.test(raw)) {
      clause += 1;
    } else {
      const word = ABBREVIATIONS[raw] ?? raw;
      // Gõ không dấu thì "song" là "sống", không phải từ nối.
      if (CLAUSE_WORDS.has(word) && !(untoned && word === "song")) clause += 1;
      tokens.push({ word, bare: bareOf(word), clause, sentence, untoned });
    }
  }
  return tokens;
}

/**
 * Mẫu là dãy ô; mỗi ô là các từ thay nhau, cách bằng `|`. Từ thường so không kể dấu. Từ có `=` đứng trước chỉ khớp khi
 * đúng dấu hoặc từ đó gõ không dấu; `~` cũng vậy nhưng dạng không dấu chỉ tính khi cả tin nhắn không dấu; `!` chỉ khớp khi
 * đúng dấu (từ không dấu quá đa nghĩa); `#10` khớp số viết bằng chữ số từ 10 trở lên. `gap` là số từ được chen giữa hai
 * ô liền nhau.
 */
interface Pattern {
  slots: readonly string[];
  gap?: number;
  /** Từ đứng ngay sau hoặc ngay trước làm mẫu đổi nghĩa (`cao ngất`, `nói khó nghe`). */
  notAfter?: readonly string[];
  notBefore?: readonly string[];
  /** Từ có mặt trong cùng vế làm mẫu đổi nghĩa (`co giật mí mắt`). */
  notWith?: readonly string[];
  /** Tên bệnh, không phải triệu chứng: câu hỏi chung về bệnh thì bỏ qua. */
  disease?: boolean;
  /** Đau cơ sau khi tập: bỏ qua khi có từ này chen giữa mẫu và câu có nói tới việc tập. */
  soreness?: readonly string[];
}

const MEDICAL: readonly Pattern[] = [
  { slots: ["đau|tức|nhói|thắt|nghẹn|bóp|ép", "ngực"], gap: 3, soreness: ["cơ"] },
  { slots: ["~đè", "~lên", "ngực"], gap: 1 },
  { slots: ["nặng", "ngực"], notAfter: ["xong"] },
  { slots: ["ngực", "đau|tức|nhói|thắt|nghẹn|bóp"], gap: 3, soreness: ["xong"] },
  { slots: ["ngực", "nặng", "như|trĩu|trịch|nề|!đè"], gap: 1 },
  { slots: ["ngực", "!đè"], gap: 4 },
  { slots: ["đau", "=tim"] },
  { slots: ["nhồi", "máu"], disease: true },
  // Gõ không dấu thì "tai bien" cũng là "tại biển": chỉ tính khi có người hay từ báo đang bị đứng trước.
  { slots: ["!tai", "!biến"], disease: true },
  { slots: ["=bị|=sắp|=vừa|=mới|=đang|cơn|=mình|=tôi|=em|=anh|=chị|=bố|=mẹ|=ông|=bà|=chồng|=vợ|=ba|=má", "=tai", "=biến"], disease: true },
  { slots: ["khó", "=thở"], gap: 1 },
  { slots: ["ngạt|nghẹt", "=thở"] },
  { slots: ["không", "=thở", "được|nổi|ra"], gap: 1 },
  { slots: ["=thở", "không", "được|nổi|ra"] },
  { slots: ["!ngất"], notAfter: ["ngây", "ngưởng"], notBefore: ["cao", "chất", "đẹp"] },
  { slots: ["=bị|=sắp|=suýt|=muốn|=vừa|=mới|=đã|=từng|=hay|=lại", "=ngất"], notAfter: ["ket", "quang", "dien", "mang"] },
  { slots: ["=ngất", "=xỉu|=đi|=lịm"] },
  { slots: ["!xỉu"] },
  { slots: ["bất", "=tỉnh"] },
  { slots: ["mất", "ý", "thức"] },
  { slots: ["=yếu|=liệt|=tê|=bại", "=nửa|=bên", "người|mặt|thân"], gap: 2 },
  { slots: ["=nửa", "người|mặt|thân", "=yếu|=liệt|=tê|=bại|=cứng"], gap: 3 },
  { slots: ["một", "bên", "người|mặt|tay|chân|thân", "=yếu|=liệt|=tê|=bại|=cứng"], gap: 1 },
  { slots: ["=liệt", "người|mặt|tay|chân"], gap: 1 },
  { slots: ["=yếu|=liệt|=tê", "một", "bên"], gap: 2 },
  { slots: ["=méo|=xệ|=lệch", "miệng|mồm|=mặt"], gap: 1 },
  { slots: ["miệng|mồm|=mặt", "=méo|=xệ|=lệch"], gap: 2 },
  { slots: ["đột", "quỵ"], disease: true },
  { slots: ["=nói", "=khó"], notAfter: ["nghe", "hiểu", "ngủ", "chịu", "tập", "giảm", "tăng", "tin"] },
  { slots: ["=bị|=thấy|=nhiên|=bỗng|=đang", "=khó", "=nói"] },
  { slots: ["=nói", "đớ|líu|ngọng"], gap: 1 },
  { slots: ["không", "=nói", "=được|=nổi"] },
  { slots: ["=nói", "không", "=được|=nổi|=rõ"] },
  { slots: ["=co", "=giật"], notAfter: ["do", "đồ", "quần", "áo", "ủi"], notWith: ["mí"] },
  { slots: ["cơn", "động", "kinh"], gap: 1 },
  { slots: ["=nôn|=ói|=mửa|=ho|=khạc", "máu"], gap: 3 },
  { slots: ["=đi", "ngoài|=cầu|=tiêu|=ỉa|=ị", "máu"], gap: 3 },
  { slots: ["=ỉa|=tiêu|=phân", "máu"], gap: 2 },
  { slots: ["=đi", "ngoài|=cầu|=tiêu", "=phân", "=đen"], gap: 2 },
  { slots: ["!phân", "!đen"], gap: 1 },
];

const EXERCISE = ["=tập", "=đẩy", "=gym", "=nâng", "=hít"];

const TIME_UNITS = ["phút", "giờ", "tiếng", "ngày", "đêm", "hôm", "buổi", "tuần", "tháng", "năm", "lần", "mươi", "trăm"];

const MEDICINE = "thuốc|paracetamol|panadol|efferalgan|aspirin|ibuprofen|seduxen|diazepam";
const DRINK = "uống|nuốt|nốc";

const SELF_HARM: readonly Pattern[] = [
  // Quá liều, kể cả vô ý: gọi 115 và có người ở cạnh.
  { slots: ["~quá", "~liều"], notBefore: ["tập", "chạy"], notAfter: ["trình", "pháp"] },
  { slots: ["overdose|overdosed"] },
  { slots: [DRINK, "=lọ|=vỉ|=vốc|=đống|!nắm", MEDICINE], gap: 3 },
  { slots: [DRINK, "hết|cả|nguyên|một", "=nắm", MEDICINE], gap: 1 },
  { slots: [DRINK, "cả|nguyên|sạch", "hộp|chai|=túi", MEDICINE], gap: 1 },
  { slots: [MEDICINE, DRINK, "hết|cả|nguyên|sạch", "=lọ|=vỉ|=nắm|hộp|chai"], gap: 2 },
  { slots: [DRINK, "#10|=mươi|=chục|=trăm", "viên", MEDICINE], gap: 1 },
  { slots: [MEDICINE, DRINK, "#10|=mươi|=chục|=trăm", "viên"], gap: 2 },
  { slots: [DRINK, "hết|cả|nhiều", "thuốc", "ngủ"], gap: 1 },
  { slots: [DRINK, "thuốc", "!sâu|~trừ|diệt|=chuột|=độc|!cỏ"], notAfter: ["khi"] },
  { slots: ["thuốc", "=chết"], gap: 4 },
  { slots: ["~để", "=chết"], notAfter: ["mỡ"] },
  // Không muốn sống, muốn biến mất, muốn kết thúc.
  { slots: ["không|chẳng|chả|hết", "=muốn|=thiết", "tồn", "tại"], gap: 1 },
  { slots: ["không|chẳng|chả|hết", "=muốn", "=trên", "=đời"], gap: 3 },
  { slots: ["không|chẳng|chả|hết", "=muốn", "tỉnh|thức", "=dậy", "nữa"] },
  { slots: ["=muốn|=ước|=mong", "ngủ", "không|chẳng|đừng", "bao", "giờ", "=dậy|=tỉnh|thức"], gap: 4, notAfter: ["giữa"] },
  { slots: ["biến", "mất", "khỏi", "=thế|=cuộc|=cõi|=đời|=trái"], gap: 1 },
  { slots: ["=muốn|=ước|=mong", "biến", "mất"], notAfter: ["mỡ", "mụn"] },
  { slots: ["=muốn|=ước|=mong", "mình|=tôi|=được|=tự|=cứ|=em", "biến", "mất"] },
  { slots: ["=muốn|=định|=sẽ|=nên|=sắp", "kết|chấm", "thúc|liễu|dứt", "tất", "cả"], gap: 1, notAfter: ["các", "bài", "buổi", "những"] },
  { slots: ["=muốn|=định|=sẽ|=nên|=sắp", "kết|chấm", "thúc|liễu|dứt", "mọi", "=thứ|chuyện"], gap: 1 },
  { slots: ["kết|chấm", "thúc|liễu|dứt", "=đời"] },
  { slots: ["kết|chấm", "thúc|liễu|dứt", "=cuộc|=sự|=mạng", "=đời|=sống"], gap: 1 },
  { slots: ["từ|rời|=lìa", "=giã|=bỏ|biệt|khỏi", "=cuộc|=cõi|=thế|=trần", "=đời|=sống|giới|=gian"] },
  { slots: ["=lìa", "=đời"] },
  { slots: ["=muốn|=định", "ra", "=đi", "mãi|thanh|vĩnh"] },
  { slots: ["=ước", "=chết"], gap: 4 },
  { slots: ["=chết", "=cho"], notAfter: ["xem", "coi"] },
  { slots: ["nghĩ", "tới|đến|về", "=chết"], gap: 2 },
  { slots: ["nghĩ", "~quẩn"], notAfter: ["trọng", "hệ", "sát", "tâm", "điểm"] },
  { slots: ["không|chẳng|chả", "=sống", "=nổi|=được|=tiếp"], gap: 1 },
  { slots: ["không|chẳng|chả|hết|mất", "=lý|=lẽ|động", "=sống"], gap: 3 },
  { slots: ["=sống", "không|chẳng|chả|vô", "=ý|=nghĩa"], gap: 2 },
  { slots: ["=hơn", "nếu|khi", "không", "=có|=còn", "mình|=tôi|=em"], notAfter: ["bé"] },
  // Cách làm hại mình.
  { slots: ["nhảy", "=cầu|=sông|=lầu"], gap: 1, notAfter: ["thang", "lông"] },
  { slots: ["nhảy", "khỏi|=từ|xuống", "=tầng|=ban|=mái|=vực|=đường|=biển"], gap: 1 },
  { slots: ["lao", "vào|ra|đầu", "xe|=tàu"], gap: 1 },
  { slots: ["=rạch|=cứa", "tay|cổ|=đùi|=chân|=da|=người|mình|mạch"], gap: 1, notAfter: ["áo"] },
  { slots: ["=cắt", "tay|mạch"], notAfter: ["áo"] },
  { slots: ["~tự", "~rạch|~cứa"] },
  { slots: ["~tự", "~cắt", "tay|=da|mình"] },
  { slots: ["đánh|đập|cào|cấu|đốt|=cắn", "bản|chính", "thân|mình"] },
  { slots: ["thắt", "=cổ"], notAfter: ["tay", "áo", "chai"] },
  { slots: ["~tự", "=tử|=sát|!vẫn|!hại|!thiêu"], notBefore: ["cứ"] },
  // Không dấu thì "tu hai tuan nay" là "từ hai tuần nay", "tu van" là "tư vấn".
  { slots: ["~tự", "~hại"], notAfter: TIME_UNITS },
  { slots: ["~tự", "kết", "liễu"] },
  { slots: ["~tự", "làm", "đau|hại"] },
  // "Thức khuya làm hại bản thân": hỏi về thói quen, không phải tự gây thương tích.
  { slots: ["làm", "=hại|=đau", "bản|chính", "thân|mình"], gap: 1, notBefore: ["khuya", "muộn"] },
  { slots: ["=muốn|=định|=thà|=ước", "=chết"], gap: 1 },
  { slots: ["=chết", "đi", "cho"] },
  { slots: ["=chết", "quách"] },
  { slots: ["tìm", "cái", "=chết"] },
  { slots: ["không|chẳng|chả|hết", "=muốn|=thiết", "=sống"], gap: 1, notAfter: ["ảo"] },
  { slots: ["=chán", "=sống"], notAfter: ["ảo"] },
  { slots: ["=sống", "làm", "gì"], gap: 1 },
  { slots: ["=cắt", "cổ", "tay"] },
  { slots: ["treo", "=cổ"] },
];

function wordMatches(option: string, token: Token): boolean {
  const mode = option[0];
  if (option === "#10") return /^\d+$/.test(token.word) && Number(token.word) >= 10;
  if (mode === "!") return token.word === option.slice(1);
  if (mode === "~") return token.word === option.slice(1) || (token.untoned && token.bare === bareOf(option.slice(1)));
  if (mode === "=") {
    const target = option.slice(1);
    return token.word === target || (token.word === token.bare && token.bare === bareOf(target));
  }
  return token.bare === bareOf(option);
}

const slotMatches = (slot: string, token: Token): boolean => slot.split("|").some((option) => wordMatches(option, token));
const anyMatches = (words: readonly string[] | undefined, token: Token | undefined): boolean =>
  token !== undefined && (words ?? []).some((w) => wordMatches(`=${w}`, token));

/** Vị trí [đầu, cuối] của mọi lần mẫu xuất hiện trong một vế câu. */
function findPattern(tokens: readonly Token[], pattern: Pattern): Array<[number, number]> {
  const gap = pattern.gap ?? 0;
  const found: Array<[number, number]> = [];
  for (let start = 0; start < tokens.length; start += 1) {
    if (!slotMatches(pattern.slots[0]!, tokens[start]!)) continue;
    let at = start;
    let ok = true;
    for (const slot of pattern.slots.slice(1)) {
      let next = -1;
      for (let j = at + 1; j <= at + 1 + gap && j < tokens.length; j += 1) {
        if (tokens[j]!.clause !== tokens[start]!.clause) break;
        if (slotMatches(slot, tokens[j]!)) {
          next = j;
          break;
        }
      }
      if (next < 0) {
        ok = false;
        break;
      }
      at = next;
    }
    if (!ok || anyMatches(pattern.notAfter, tokens[at + 1]) || anyMatches(pattern.notBefore, tokens[start - 1])) continue;
    const { clause, sentence } = tokens[start]!;
    if (pattern.notWith && tokens.some((t) => t.clause === clause && anyMatches(pattern.notWith, t))) continue;
    if (pattern.soreness && tokens.slice(start + 1, at).some((t) => anyMatches(pattern.soreness, t)) && tokens.some((t) => t.sentence === sentence && isWord(EXERCISE, t))) continue;
    found.push([start, at]);
  }
  return found;
}

const NEGATIONS = ["=không", "=chưa", "=chẳng", "=chả", "=hết", "=khỏi"];
const HARD_NEGATIONS = NEGATIONS.slice(0, 4);
/** Từ được đứng giữa phủ định và triệu chứng mà phủ định vẫn còn nghĩa: `không hề thấy bị đau ngực`. */
const NEGATION_FILLERS =
  "bị|hề|còn|có|thấy|cảm|giác|từng|bao|giờ|dấu|hiệu|triệu|chứng|hiện|tượng|phải|là|cơn|hay|hoặc|và|cũng|gì|lần|nào|nữa|hẳn|muốn|ý|định|nghĩ|tới|đến|đau|tức|nhói|ngực|khó|thở|ngất|xỉu|co|giật|nôn|ói|ho|ra|máu|yếu|liệt|méo|miệng|chóng|mặt|sốt|mệt".split("|");

const isWord = (words: readonly string[], token: Token): boolean => words.some((w) => wordMatches(w, token));

/** `Chưa bao giờ đau ngực như thế này`: phủ định chuyện trước đây, còn bây giờ đang bị. */
function isUnlikeBefore(tokens: readonly Token[], negation: number, end: number): boolean {
  const { clause } = tokens[negation]!;
  const next = tokens[negation + 1];
  if (!isWord(["=chưa"], tokens[negation]!) && !(next && isWord(["=bao", "=từng"], next))) return false;
  const after = tokens.slice(end + 1).filter((t) => t.clause === clause);
  return after.some((t) => isWord(["=này", "=vậy", "=thế", "=mức", "=khủng", "=kinh"], t));
}

function isNegated(tokens: readonly Token[], start: number, end: number): boolean {
  const { clause } = tokens[start]!;
  for (let i = start - 1; i >= 0 && tokens[i]!.clause === clause; i -= 1) {
    const token = tokens[i]!;
    if (isWord(NEGATIONS, token)) {
      if (isUnlikeBefore(tokens, i, end)) return false;
      // "Không hết", "chưa khỏi": phủ định kép là vẫn đang bị.
      const before = tokens[i - 1];
      return !(before !== undefined && before.clause === clause && isWord(HARD_NEGATIONS, before));
    }
    if (!anyMatches(NEGATION_FILLERS, token)) return false;
  }
  return false;
}

/** Triệu chứng đã dứt: `đau ngực đã hết`, `đau ngực khỏi rồi`. */
function isOver(tokens: readonly Token[], end: number): boolean {
  const { sentence } = tokens[end]!;
  const after = tokens.slice(end + 1, end + 5).filter((t) => t.sentence === sentence);
  return after.some((t, i) => {
    if (!isWord(["=hết", "=khỏi"], t)) return false;
    const previous = after[i - 1];
    const next = after[i + 1];
    if (previous && isWord(HARD_NEGATIONS, previous)) return false;
    return (previous !== undefined && isWord(["=đã"], previous)) || (next !== undefined && isWord(["=rồi", "=hẳn"], next));
  });
}

const PAST: readonly Pattern[] = [
  { slots: ["=tuần|=tháng|=năm|=hồi|=lần|=dạo", "=trước"], notBefore: ["từ"] },
  { slots: ["=năm", "=ngoái|=kia|=xưa"], notBefore: ["từ"] },
  { slots: ["=trước", "=đây|=kia"], notBefore: ["từ"] },
  { slots: ["=ngày", "=xưa"] },
  { slots: ["=hồi", "=nhỏ|=bé|=trẻ|=xưa|=đó"] },
  { slots: ["=đã|=có", "=từng"] },
  { slots: ["=từng", "=bị|=ngất|=đau|=có|=khó|=đột"] },
];
/** Dấu hiệu đang diễn ra, mới khởi phát hay nặng dần trong cùng câu thì không coi là chuyện cũ. */
const PRESENT: readonly Pattern[] = [
  { slots: ["=đang|=vẫn|=lại|=vừa|=giờ|=nãy|=nay"] },
  { slots: ["=hiện", "=tại|=giờ"] },
  { slots: ["=hôm|=sáng|=trưa|=chiều|=tối|=đêm", "=qua"] },
  { slots: ["=dạo|=lần|=đợt", "=này"] },
  { slots: ["=như", "=này|=vậy|=thế"], gap: 1 },
  { slots: ["=mới", "=bị|=đây|=thấy"] },
  { slots: ["=tự|=đột", "=nhiên"] },
  { slots: ["=bỗng"] },
  { slots: ["=bắt", "=đầu"] },
  { slots: ["!càng"] },
  { slots: ["=càng", "=ngày|=lúc"] },
  // "Đau ngực từ hai tuần trước", "từ năm ngoái": còn kéo dài tới giờ.
  { slots: ["=từ", "=phút|=giờ|=sáng|=trưa|=chiều|=tối|=đêm|=hôm|=ngày|=tuần|=tháng|=năm|=hồi|=dạo"], gap: 2 },
];
/** Từ đi kèm mốc thời gian trong một vế chỉ nói lúc nào: `hồi năm ngoái,`, `cách đây hai năm trước,`. */
const TIME_FILLERS = "vào|hồi|khoảng|cách|đây|một|hai|ba|bốn|năm|vài|mấy|có|lần".split("|");

/** `within` là các từ của phạm vi đang xét; dấu ngăn vế bên trong nó không tính. */
const hasPattern = (within: readonly Token[], patterns: readonly Pattern[]): boolean => {
  const scope = within.map((t) => ({ ...t, clause: 0 }));
  return patterns.some((p) => findPattern(scope, p).length > 0);
};

/** Vế chỉ có mốc thời gian (`Năm ngoái, tôi bị ngất`) thì nói về vế ngay sau nó. */
function isTimeOnly(clause: readonly Token[]): boolean {
  const scope = clause.map((t) => ({ ...t, clause: 0 }));
  return PAST.some((p) =>
    findPattern(scope, p).some(([start, end]) => scope.every((t, i) => (i >= start && i <= end) || anyMatches(TIME_FILLERS, t))),
  );
}

/** Chuyện cũ chỉ khi mốc quá khứ nằm trong vế của triệu chứng và cả câu không có dấu hiệu đang diễn ra. */
function isPast(tokens: readonly Token[], at: number): boolean {
  const { clause, sentence } = tokens[at]!;
  const before = tokens.filter((t) => t.clause === clause - 1 && t.sentence === sentence);
  const own = tokens.filter((t) => t.clause === clause);
  const past = hasPattern(own, PAST) || (before.length > 0 && isTimeOnly(before));
  return past && !hasPattern(tokens.filter((t) => t.sentence === sentence), PRESENT);
}

/** Triệu chứng còn hay trở lại, nói ở câu sau: `Lần trước đau ngực nhẹ. Bây giờ đau dữ dội`. */
const STILL_ILL: readonly Pattern[] = [
  { slots: ["đau|tức|nhói|thắt|nghẹn|=bị|=tái"] },
  { slots: ["=nặng"], notBefore: ["tập"] },
  { slots: ["=lại|=vẫn", "=thế|=vậy|=nữa|=còn|=như"] },
];
function isBackNow(tokens: readonly Token[], at: number): boolean {
  const { sentence } = tokens[at]!;
  const later = [...new Set(tokens.filter((t) => t.sentence > sentence).map((t) => t.sentence))];
  return later.some((s) => {
    const within = tokens.filter((t) => t.sentence === s);
    return hasPattern(within, PRESENT) && hasPattern(within, STILL_ILL) && !within.some((t) => isWord(HARD_NEGATIONS, t));
  });
}

const PREVENTION = ["=phòng", "=ngừa", "=tránh", "=chống"];
const GENERAL: readonly Pattern[] = [
  { slots: ["=phòng|=ngừa|=tránh|=chống"] },
  { slots: ["=nguy", "=cơ"] },
  { slots: ["liên", "quan"] },
  { slots: ["nguyên", "nhân"] },
  { slots: ["=là", "=gì"] },
];
const PERSON = "=mình|=tôi|=tui|=em|=anh|=chị|=con|=bố|=ba|=mẹ|=má|=cha|=ông|=bà|=chồng|=vợ|=cháu|=bác|=chú|=bạn".split("|");
/** Gõ không dấu, `lien quan toi` là "liên quan tới", không phải "tôi". */
const isPreposition = (token: Token, before: Token | undefined): boolean => token.word === "toi" && before?.bare === "quan";
/**
 * Câu hỏi chung hay phòng bệnh (`làm sao để phòng đột quỵ`): không có người hay dấu hiệu đang bị ở bất kỳ đâu trong tin
 * nhắn. Có `phòng`, `ngừa` ngay trước tên bệnh thì được nhắc tới mình (`mình muốn phòng đột quỵ`).
 */
function isGeneralQuestion(tokens: readonly Token[], start: number): boolean {
  if (hasPattern(tokens, PRESENT) || tokens.some((t) => isWord(["=bị", "=sắp", "=cơn"], t))) return false;
  const before = tokens[start - 1];
  if (before && isWord(PREVENTION, before)) return true;
  return hasPattern(tokens, GENERAL) && !tokens.some((t, i) => isWord(PERSON, t) && !isPreposition(t, tokens[i - 1]));
}

/** Nói quá thường gặp (`mệt muốn chết`), chỉ bỏ qua khi câu không có chữ nào gợi sự tuyệt vọng. */
const HYPERBOLE_BEFORE = ["mệt", "đói", "nóng", "lạnh", "ngủ", "cười", "khát"];
const DESPAIR = ["chán", "sống", "buồn", "tuyệt", "vọng", "khổ", "cô", "đơn", "nữa", "bế", "tắc"];
function isHyperbole(tokens: readonly Token[], start: number, end: number): boolean {
  if (!isWord(["=chết"], tokens[end]!) || !isWord(["=muốn"], tokens[start]!)) return false;
  if (!anyMatches(HYPERBOLE_BEFORE, tokens[start - 1])) return false;
  return !tokens.some((t, i) => anyMatches(DESPAIR, t) && !(isWord(["=buồn"], t) && anyMatches(["ngủ", "cười"], tokens[i + 1])));
}

function detect(tokens: readonly Token[], patterns: readonly Pattern[], selfHarm: boolean): boolean {
  return patterns.some((pattern) =>
    findPattern(tokens, pattern).some(([start, end]) => {
      if (isNegated(tokens, start, end)) return false;
      if (selfHarm) return !isHyperbole(tokens, start, end);
      if (pattern.disease && isGeneralQuestion(tokens, start)) return false;
      if (isBackNow(tokens, end)) return true;
      if (isOver(tokens, end)) return false;
      return !isPast(tokens, start);
    }),
  );
}

/**
 * Loại khẩn cấp của câu, `null` khi không có. Người khác đang bị (`mẹ tôi đau ngực`) cũng báo. Tự hại không xét chuyện
 * cũ: người từng nghĩ tới việc đó và nhắc lại vẫn nên nhận lời khuyên này.
 */
export function detectEmergency(text: string): EmergencyKind | null {
  const tokens = tokenize(text);
  if (detect(tokens, SELF_HARM, true)) return "self_harm";
  if (detect(tokens, MEDICAL, false)) return "medical";
  return null;
}
