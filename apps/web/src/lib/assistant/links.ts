export const ASSISTANT_PATH = "/tro-ly";
export const CONVERSATIONS_PATH = "/tro-ly/cuoc-tro-chuyen";
export const ASSISTANT_CONSENT_HREF = "/toi/tro-ly?tu=tro-ly#dong-y";
export const ASSISTANT_MODEL_HREF = "/toi/tro-ly#nguon-ai";
export const ASSISTANT_KEY_HREF = "/toi/tro-ly/khoa";
/** Giá trị `?cuoc=` mở màn trống. */
export const NEW_CONVERSATION = "moi";

/** Địa chỉ một cuộc; giữ `?kich-ban=` để chế độ mock không đổi kịch bản giữa chừng. */
export function conversationHref(conversation: string | null, scenario?: string): string {
  return withQuery(ASSISTANT_PATH, { cuoc: conversation, "kich-ban": scenario });
}

export function conversationsHref(scenario?: string): string {
  return withQuery(CONVERSATIONS_PATH, { "kich-ban": scenario });
}

function withQuery(path: string, params: Record<string, string | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return query.size > 0 ? `${path}?${query.toString()}` : path;
}

/** Liên kết dẫn chứng chỉ được ở trong app: `/\máy-khác` cũng bị trình duyệt hiểu là địa chỉ ngoài. */
export function isInternalHref(href: string): boolean {
  try {
    const base = "https://kinetiq.invalid";
    return href.startsWith("/") && new URL(href, base).origin === base;
  } catch {
    return false;
  }
}
