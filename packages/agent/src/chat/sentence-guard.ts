// Chặn số bịa trước khi chữ tới màn hình: chữ của mô hình gom lại theo câu hoặc dòng, câu có số không rõ nguồn thì bỏ. Câu
// đã hiện không bao giờ phải thu lại.
import type { ChatNumbers } from "./chat-numbers.js";

/** Câu cuối khi có phần bị bỏ. */
export const WITHHELD_NOTE = "Mình đã bỏ một phần câu trả lời vì chưa kiểm được số liệu trong đó.";

const LIST_NUMBER_ONLY = /(?:^|\n)\s*(?:[-•*]\s+)?(?:\*\*)?\d{1,2}\.$/;

/** Vị trí ngay sau câu đầu tiên đã trọn trong `buffer`; `-1` khi chưa có. Câu gồm cả khoảng trắng theo sau. */
function sentenceEnd(buffer: string): number {
  for (let i = 0; i < buffer.length; i += 1) {
    const ch = buffer[i]!;
    let end = -1;
    if (ch === "\n") end = i;
    else if (/[.!?…]/.test(ch)) {
      let j = i + 1;
      while (j < buffer.length && /[.!?…"”')\]*]/.test(buffer[j]!)) j += 1;
      if (j >= buffer.length) return -1; // chưa biết ký tự kế: có thể là `8.432`
      if (!/\s/.test(buffer[j]!)) continue;
      if (LIST_NUMBER_ONLY.test(buffer.slice(0, i + 1))) continue;
      // Không cắt giữa cặp `**` để định dạng còn nguyên khi một câu bị bỏ.
      if ((buffer.slice(0, j).split("**").length - 1) % 2 === 1) continue;
      end = j;
    }
    if (end < 0) continue;
    let k = end;
    while (k < buffer.length && /\s/.test(buffer[k]!)) k += 1;
    // Khoảng trắng kéo tới cuối thì chờ thêm: dòng trống tách đoạn phải đi trọn.
    return k >= buffer.length ? -1 : k;
  }
  return -1;
}

export class SentenceGuard {
  private buffer = "";
  /** Khoảng trắng nợ lại, chỉ phát khi có chữ theo sau. */
  private gap = "";
  private lineHasText = false;
  private emitted = "";
  withheld = 0;

  constructor(
    private readonly numbers: ChatNumbers,
    private readonly emit: (text: string) => void,
  ) {}

  /** Chữ đã hiện, đúng bằng mọi mảnh đã phát ghép lại. */
  get text(): string {
    return this.emitted;
  }

  push(chunk: string): void {
    this.buffer += chunk;
    for (let end = sentenceEnd(this.buffer); end > 0; end = sentenceEnd(this.buffer)) {
      const piece = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end);
      this.release(piece);
    }
  }

  /** Hết một lượt của mô hình: phát nốt phần còn lại. `drop` bỏ câu dở khi mô hình bị cắt giữa chừng. */
  flush({ drop = false } = {}): void {
    const rest = this.buffer;
    this.buffer = "";
    if (!drop) this.release(rest);
  }

  /** Câu do máy chủ viết, thành đoạn riêng. */
  note(sentence: string): void {
    this.paragraph();
    this.write(sentence);
  }

  /** Tách đoạn trước chữ của lượt sau. */
  paragraph(): void {
    this.gap = "\n\n";
    this.lineHasText = false;
  }

  private release(piece: string): void {
    const body = piece.trimEnd();
    const tail = piece.slice(body.length);
    if (body === "") return;
    const newline = tail.includes("\n");
    if (this.numbers.unknownIn(body).length > 0) {
      this.withheld += 1;
      // Bỏ cả dòng thì bỏ luôn dấu xuống dòng của nó, trừ khi đó là dòng trống tách đoạn.
      if (newline && (this.lineHasText || tail.split("\n").length > this.gap.split("\n").length)) this.gap = tail;
      if (newline) this.lineHasText = false;
      return;
    }
    this.write(body);
    this.gap = tail;
    this.lineHasText = !newline;
  }

  private write(body: string): void {
    const text = this.emitted === "" ? body.trimStart() : this.gap + body;
    this.gap = "";
    this.lineHasText = true;
    this.emitted += text;
    this.emit(text);
  }
}
