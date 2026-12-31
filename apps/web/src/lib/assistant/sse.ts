/** Một khối sự kiện SSE đã ghép đủ dòng. */
export interface SseFrame {
  event: string;
  data: string;
}

/**
 * Bộ đọc `text/event-stream` tăng dần. Mạng cắt luồng ở bất kỳ đâu (giữa dòng, giữa `\r\n`, giữa hai dòng `data:`),
 * nên phần chưa đủ dòng luôn được giữ lại chờ mẩu kế; khối chưa có dòng trống kết thúc thì không bao giờ phát ra.
 */
export function createSseParser(): { push: (chunk: string) => SseFrame[] } {
  let buffer = "";
  let started = false;
  let event = "";
  let data: string[] = [];

  function takeLine(line: string): SseFrame | null {
    if (line === "") {
      const frame = data.length > 0 ? { event: event || "message", data: data.join("\n") } : null;
      event = "";
      data = [];
      return frame;
    }
    const colon = line.indexOf(":");
    if (colon === 0) return null; // Dòng chú thích, máy chủ dùng để giữ kết nối.
    const field = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? "" : line.slice(colon + 1).replace(/^ /, "");
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
    return null;
  }

  return {
    push(chunk) {
      buffer += chunk;
      if (!started && buffer !== "") {
        started = true;
        if (buffer.startsWith("\uFEFF")) buffer = buffer.slice(1);
      }
      const frames: SseFrame[] = [];
      const lineEnd = /\r\n|\r|\n/g;
      let from = 0;
      for (let match = lineEnd.exec(buffer); match; match = lineEnd.exec(buffer)) {
        // `\r` ở cuối mẩu có thể là nửa đầu của `\r\n`: chờ mẩu kế.
        if (match[0] === "\r" && match.index === buffer.length - 1) break;
        const frame = takeLine(buffer.slice(from, match.index));
        if (frame) frames.push(frame);
        from = match.index + match[0].length;
      }
      buffer = buffer.slice(from);
      return frames;
    },
  };
}
