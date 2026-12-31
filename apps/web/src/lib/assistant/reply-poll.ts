import type { AiMessage } from "@kinetiq/contracts";

export const POLL_FAST_MS = 2_000;
export const POLL_SLOW_MS = 5_000;
/** Sau chừng này thì hỏi thưa hơn. */
export const POLL_FAST_FOR_MS = 30_000;
/** Vẫn `streaming` sau chừng này (tính lúc màn đang mở) thì thôi hỏi. */
export const POLL_GIVE_UP_MS = 180_000;

export interface PollReplyOptions {
  /** Đọc lại câu trả lời từ máy chủ. */
  load: () => Promise<AiMessage>;
  signal: AbortSignal;
  /** Mỗi lần đọc được, kể cả khi vẫn đang viết. */
  onMessage: (message: AiMessage) => void;
  /** Lỗi khi đọc: trả `true` để thôi hỏi, `false` để thử lại ở nhịp sau. */
  onError: (error: unknown) => boolean;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason as Error);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

function untilVisible(signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const finish = (settle: () => void) => {
      document.removeEventListener("visibilitychange", check);
      signal.removeEventListener("abort", abort);
      settle();
    };
    const check = () => {
      if (!document.hidden) finish(resolve);
    };
    const abort = () => finish(() => reject(signal.reason as Error));
    document.addEventListener("visibilitychange", check);
    signal.addEventListener("abort", abort, { once: true });
  });
}

/**
 * Hỏi lại một câu trả lời đang viết tới khi nó đổi trạng thái. App ở nền thì ngừng hỏi; quay lại thì hỏi ngay và tính
 * lại thời gian chờ, vì khoảng ở nền không nói gì về máy chủ.
 */
export async function pollReply({ load, signal, onMessage, onError }: PollReplyOptions): Promise<"settled" | "gave-up" | "failed"> {
  let since = Date.now();
  for (;;) {
    signal.throwIfAborted();
    if (document.hidden) {
      await untilVisible(signal);
      since = Date.now();
    }
    try {
      const message = await load();
      signal.throwIfAborted();
      onMessage(message);
      if (message.status !== "streaming") return "settled";
    } catch (error) {
      signal.throwIfAborted();
      if (onError(error)) return "failed";
    }
    const elapsed = Date.now() - since;
    if (elapsed >= POLL_GIVE_UP_MS) return "gave-up";
    await wait(elapsed < POLL_FAST_FOR_MS ? POLL_FAST_MS : POLL_SLOW_MS, signal);
  }
}
