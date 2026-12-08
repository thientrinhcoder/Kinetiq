import { toAuthFailure, type AuthErrorSource } from "./errors";
import type { AuthFailure } from "./types";

export type AuthFetch = typeof fetch;

/** Nhánh lỗi giữ `status` và `body` thô cho người gọi cần đọc thêm (ví dụ `VALIDATION_FAILED` kèm `details`). */
export type AuthResponse =
  | { ok: true; status: number; body: unknown }
  | { ok: false; failure: AuthFailure; status?: number; body?: unknown };

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

async function readBody(response: Response): Promise<unknown> {
  try {
    const text = await response.text();
    return text === "" ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * Gọi `/api/*` cùng origin (Next chuyển tiếp sang apps/api) kèm cookie phiên. Lỗi đi qua
 * `toAuthFailure`; `AbortError` do người gọi huỷ được ném lại nguyên.
 */
export async function authRequest(
  method: "GET" | "POST",
  path: `/api/${string}`,
  options: { body?: unknown; context: Extract<AuthErrorSource, { kind: "http" }>["context"]; fetch?: AuthFetch },
): Promise<AuthResponse> {
  const fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetchImpl(path, {
      method,
      credentials: "include",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch (cause) {
    if (isAbortError(cause)) throw cause;
    return { ok: false, failure: toAuthFailure({ kind: "network", cause }) };
  }

  const body = await readBody(response);
  if (response.ok) return { ok: true, status: response.status, body };
  return {
    ok: false,
    status: response.status,
    body,
    failure: toAuthFailure({
      kind: "http",
      status: response.status,
      body,
      retryAfter: response.headers.get("Retry-After") ?? response.headers.get("X-Retry-After"),
      context: options.context,
    }),
  };
}
