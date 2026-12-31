import {
  AiChatErrorCodeSchema,
  AiChatEventSchema,
  ApiErrorSchema,
  type AiChatErrorCode,
  type AiChatEvent,
  type AiChatRequest,
} from "@kinetiq/contracts";
import { ApiClientError } from "@/lib/api";
import { createSseParser } from "./sse";

/** Không có byte nào trong chừng này thì coi như luồng đã đứt và chuyển sang hỏi lại. */
export const STREAM_IDLE_MS = 45_000;
/** Vừa quay lại từ nền: iOS có thể đã giết kết nối mà không báo lỗi, nên chỉ chờ ngắn. */
export const STREAM_RESUME_MS = 4_000;

/** Máy chủ từ chối lượt hỏi trước khi mở luồng, với một mã của trợ lý. */
export class ChatRejectedError extends Error {
  override readonly name = "ChatRejectedError";
  constructor(readonly code: AiChatErrorCode) {
    super(code);
  }
}

/** Luồng đứt khi chưa có `done` hay `error`. Máy chủ có thể vẫn đang viết: đây không phải là dừng. */
export class ChatStreamBrokenError extends Error {
  override readonly name = "ChatStreamBrokenError";
}

export interface ChatStreamOptions {
  signal: AbortSignal;
  onEvent: (event: AiChatEvent) => void;
}

const KNOWN_EVENTS: ReadonlySet<unknown> = new Set(AiChatEventSchema.options.map((option) => option.shape.type.value));

/** `null` khi gặp loại sự kiện mới mà bản web này chưa biết; sự kiện đã biết mà sai dạng thì luồng coi như hỏng. */
export function parseChatEvent(data: string): AiChatEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch (cause) {
    throw new ChatStreamBrokenError("Sự kiện không phải JSON", { cause });
  }
  const type = typeof value === "object" && value !== null && "type" in value ? value.type : undefined;
  if (typeof type === "string" && !KNOWN_EVENTS.has(type)) return null;
  const parsed = AiChatEventSchema.safeParse(value);
  if (!parsed.success) throw new ChatStreamBrokenError("Sự kiện lệch hợp đồng", { cause: parsed.error });
  return parsed.data;
}

async function toRequestError(response: Response): Promise<Error> {
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  const error = typeof body === "object" && body !== null && "error" in body ? body.error : undefined;
  const code = AiChatErrorCodeSchema.safeParse(
    typeof error === "object" && error !== null && "code" in error ? error.code : undefined,
  );
  if (code.success) return new ChatRejectedError(code.data);
  const known = ApiErrorSchema.safeParse(body);
  const { status } = response;
  return new ApiClientError({
    kind: status === 401 ? "unauthorized" : status === 403 ? "forbidden" : status === 429 ? "rate_limited" : "http",
    status,
    code: known.success ? known.data.error.code : undefined,
    serverMessage: known.success ? known.data.error.message : undefined,
  });
}

/**
 * `POST /api/me/ai/chat` rồi đọc luồng tới `done` hoặc `error`. Xong bình thường khi đã giao sự kiện cuối. Ném
 * `ChatRejectedError` hay `ApiClientError` khi chưa mở được luồng, `ChatStreamBrokenError` khi luồng đứt giữa chừng,
 * `AbortError` khi nơi gọi tự huỷ. Huỷ chỉ đóng kết nối, không dừng câu trả lời ở máy chủ.
 */
export async function streamChat(
  request: AiChatRequest,
  { signal, onEvent }: ChatStreamOptions,
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
): Promise<void> {
  signal.throwIfAborted();
  const connection = new AbortController();
  const forwardAbort = () => connection.abort(signal.reason);
  signal.addEventListener("abort", forwardAbort, { once: true });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => connection.abort(new ChatStreamBrokenError("Luồng im quá lâu")), ms);
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") arm(STREAM_RESUME_MS);
  };
  const hasDocument = typeof document !== "undefined";
  if (hasDocument) document.addEventListener("visibilitychange", onVisible);
  arm(STREAM_IDLE_MS);

  try {
    let response: Response;
    try {
      response = await fetchImpl("/api/me/ai/chat", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(request),
        signal: connection.signal,
      });
    } catch (cause) {
      signal.throwIfAborted();
      throw new ApiClientError({ kind: "network", offline: typeof navigator !== "undefined" && !navigator.onLine, cause });
    }
    if (!response.ok) throw await toRequestError(response);
    if (!response.body || !(response.headers.get("Content-Type") ?? "").includes("text/event-stream")) {
      throw new ApiClientError({ kind: "contract", status: response.status });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    const parser = createSseParser();
    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (cause) {
        signal.throwIfAborted();
        throw new ChatStreamBrokenError("Mất kết nối giữa luồng", { cause });
      }
      signal.throwIfAborted();
      if (chunk.done) throw new ChatStreamBrokenError("Luồng đóng khi chưa có sự kiện cuối");
      arm(STREAM_IDLE_MS);
      for (const frame of parser.push(decoder.decode(chunk.value, { stream: true }))) {
        const event = parseChatEvent(frame.data);
        if (!event) continue;
        onEvent(event);
        if (event.type === "done" || event.type === "error") return;
      }
    }
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", forwardAbort);
    if (hasDocument) document.removeEventListener("visibilitychange", onVisible);
    connection.abort();
  }
}
