// Bản luật rút gọn khi người dùng chưa cho đọc lịch sử (Spec §10.8): chỉ số và điểm của chính hôm nay được gửi. Nền 28 ngày,
// số hôm qua, nợ ngủ, độ đều, phút cường độ tuần, tải 7/28 ngày và thói quen 90 ngày đều là lịch sử, kể cả khi nằm trong câu
// của bản luật. Chip lọc theo danh sách được phép: chip mới thêm sau này mặc định không được gửi.
import type { AdviceFigure, DayAdvice } from "@kinetiq/contracts";

const TODAY_FIGURES: ReadonlySet<string> = new Set([
  "Hồi phục",
  "HRV đêm qua",
  "Nhịp tim nghỉ",
  "Ngủ đêm qua",
  "Điểm Giấc ngủ",
  "Nhu cầu ngủ",
  "Giờ nên đi ngủ",
  "Strain mục tiêu",
  "Nước trong ngày",
  "Cân nặng",
  "Mỗi kg",
  "Giờ thở chậm",
  "Năng lượng 14:00",
]);

export const todayFigures = (figures: readonly AdviceFigure[]): AdviceFigure[] => figures.filter((f) => TODAY_FIGURES.has(f.label));

/** Dấu hiệu một câu nói về các ngày trước. */
const HISTORY =
  /(?<!cuối )tuần|tháng|hôm qua|thường ngày|gần nhất|gần đây|(?<!\p{L})nền(?! hiếu khí)|nợ ngủ|độ đều|đang đều|các đêm|\d+ (?:ngày|đêm)|liên tiếp|(?<!\p{L})liền(?!\p{L})|chuỗi|→|trung bình|(?<!\p{L})tải(?!\p{L})|phút cường độ|bù cường độ|sắp ốm|thói quen/iu;
/** Đuôi giải thích của câu kê bài dẫn chuỗi ngày hay tải tập; phần kê bài phía trước vẫn được gửi. */
const HISTORY_SUFFIX = /: ngày nhẹ sau chuỗi Strain cao|\s*để kéo tải (?:tập )?lên(?: dần)?/gu;
/** Câu hồi phục dạng `<chuỗi số các đêm>: <việc nên làm>`, kể cả khi chuỗi chỉ có một đêm. */
const READING_LEAD = /^(?:HRV đêm|Nhịp tim nghỉ|Nhịp thở khi ngủ|SpO2 khi ngủ)\s[^:]*: /u;

/** Bỏ phần lịch sử của một câu, giữ việc nên làm hôm nay; `null` khi không còn gì gửi được. */
export function todayText(text: string): string | null {
  const kept = text
    .replace(HISTORY_SUFFIX, "")
    .replace(READING_LEAD, "")
    .split("; ")
    .flatMap((part) => {
      if (!HISTORY.test(part)) return [part];
      // `<lý do dẫn lịch sử>: <việc nên làm>`: giữ việc nên làm.
      const action = part.slice(part.lastIndexOf(": ") + 2);
      return part.includes(": ") && !/^Nợ ngủ|^Độ đều/u.test(part) && !HISTORY.test(action) && !/^thêm /u.test(action) ? [action] : [];
    })
    .join("; ")
    .trim();
  return kept === "" ? null : kept;
}

const kept = (texts: readonly string[]): string[] => texts.flatMap((t) => todayText(t) ?? []);

/** Bản luật chỉ còn số và câu của hôm nay. Chỉ để gửi mô hình và gom số được phép; thẻ luôn dùng bản luật đầy đủ. */
export function todayOnlyRules(rules: DayAdvice): DayAdvice {
  return {
    ...rules,
    headline: todayText(rules.headline) ?? "",
    sections: rules.sections.map((s) => {
      // Phần Thói quen chỉ có liên quan tính từ nhật ký 90 ngày.
      if (s.kind === "habits") return { ...s, lines: [], reason: { text: "", figures: [] } };
      return { ...s, lines: kept(s.lines), reason: { text: todayText(s.reason.text) ?? "", figures: todayFigures(s.reason.figures) } };
    }),
  };
}

export const todayObservations = kept;
