// Chữ của mô hình chỉ được dựng thành đoạn và danh sách gạch đầu dòng. Không liên kết, ảnh, bảng hay HTML: chữ đó có thể
// bị dữ liệu người dùng lái, nên mọi thứ khác giữ nguyên là chữ.

/** Một khúc chữ; `key` là vị trí bắt đầu nên khúc cũ giữ nguyên phần tử khi chữ mới nối vào. */
export interface TextRun {
  key: number;
  text: string;
}
export type TextBlock =
  | { kind: "paragraph"; key: number; runs: TextRun[] }
  | { kind: "list"; key: number; items: { key: number; runs: TextRun[] }[] };

const BULLET = /^\s*- /;

/** Chia `[start, end)` tại các mốc `cuts` (vị trí mỗi lần chữ mới tới) và bỏ dấu `**`. */
function toRuns(content: string, start: number, end: number, cuts: readonly number[]): TextRun[] {
  const edges = [start, ...cuts.filter((cut) => cut > start && cut < end), end];
  const runs: TextRun[] = [];
  for (let index = 0; index < edges.length - 1; index += 1) {
    const from = edges[index] ?? start;
    const text = content.slice(from, edges[index + 1]).replaceAll("**", "");
    if (text !== "") runs.push({ key: from, text });
  }
  return runs;
}

/** Dòng trống tách đoạn; các dòng liền nhau mở bằng `- ` thành danh sách. */
export function parseMessageText(content: string, cuts: readonly number[] = []): TextBlock[] {
  const blocks: TextBlock[] = [];
  let paragraph: { start: number; end: number } | null = null;
  let list: Extract<TextBlock, { kind: "list" }> | null = null;

  const closeParagraph = () => {
    if (paragraph) {
      blocks.push({
        kind: "paragraph",
        key: paragraph.start,
        runs: toRuns(content, paragraph.start, paragraph.end, cuts),
      });
    }
    paragraph = null;
  };

  let start = 0;
  for (const line of content.split("\n")) {
    const end = start + line.length;
    const bullet = BULLET.exec(line);
    if (line.trim() === "") {
      closeParagraph();
      list = null;
    } else if (bullet) {
      closeParagraph();
      if (!list) {
        list = { kind: "list", key: start, items: [] };
        blocks.push(list);
      }
      list.items.push({ key: start, runs: toRuns(content, start + bullet[0].length, end, cuts) });
    } else {
      list = null;
      paragraph = { start: paragraph ? (paragraph as { start: number }).start : start, end };
    }
    start = end + 1;
  }
  closeParagraph();
  return blocks;
}

/** Bản đọc một lần cho trình đọc màn hình: bỏ dấu gạch và dấu đậm. */
export function spokenMessage(content: string, evidenceCount: number): string {
  const text = content
    .replaceAll("**", "")
    .split("\n")
    .map((line) => line.replace(BULLET, "").trim())
    .filter((line) => line !== "")
    .join(" ");
  return evidenceCount > 0 ? `${text} Có ${evidenceCount} nguồn số liệu.` : text;
}
