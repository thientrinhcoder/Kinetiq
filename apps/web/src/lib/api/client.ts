import { ApiErrorSchema } from "@kinetiq/contracts";
import { aiCodeFromBody, ApiClientError, parseRetryAfter, retryAfterFromBody, type ApiErrorKind } from "./errors";
import type { Endpoint } from "./endpoints";

export interface ApiClientOptions {
  /**
   * Gốc URL ghép trước `/api/...`. Mặc định: rỗng trên trình duyệt (cùng origin, qua
   * rewrite của Next); trên server là `KINETIQ_API_URL` hoặc `http://localhost:3001`.
   */
  baseUrl?: string;
  /** Header thêm vào mọi yêu cầu, ví dụ chuyển tiếp cookie phiên khi gọi từ server. */
  headers?: HeadersInit;
  /** Gọi khi nhận 401, trước khi ném lỗi. Màn đăng nhập sau này nối vào đây để chuyển trang. */
  onUnauthorized?: (error: ApiClientError) => void;
  fetch?: typeof fetch;
  now?: () => number;
}

export interface CallOptions {
  searchParams?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

/** Endpoint có thân thì bắt buộc `body` đúng kiểu; không có thân thì cấm `body`. */
export type CallArgs<Req> = [Req] extends [never]
  ? [options?: CallOptions & { body?: never }]
  : [options: CallOptions & { body: Req }];

export interface ApiClient {
  call<Req, Res>(endpoint: Endpoint<Req, Res>, ...args: CallArgs<NoInfer<Req>>): Promise<Res>;
}

function defaultBaseUrl(): string {
  if (typeof window !== "undefined") return "";
  return process.env.KINETIQ_API_URL ?? "http://localhost:3001";
}

function buildUrl(baseUrl: string, path: string, searchParams?: CallOptions["searchParams"]): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams ?? {})) {
    if (value !== undefined) query.set(key, value);
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return `${baseUrl.replace(/\/+$/, "")}${path}${suffix}`;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

async function readJson(response: Response): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    const text = await response.text();
    return { ok: true, value: text === "" ? undefined : JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

function kindOfStatus(status: number): ApiErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 429) return "rate_limited";
  return "http";
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
  const now = options.now ?? Date.now;

  return {
    async call<Req, Res>(endpoint: Endpoint<Req, Res>, ...args: CallArgs<NoInfer<Req>>): Promise<Res> {
      const callOptions: CallOptions & { body?: Req } = args[0] ?? {};
      const headers = new Headers(options.headers);
      headers.set("Accept", "application/json");
      const hasBody = callOptions.body !== undefined;
      // `FormData` (gửi tệp) để trình duyệt tự đặt `multipart/form-data` kèm boundary; thân khác là JSON.
      const formBody =
        typeof FormData !== "undefined" && callOptions.body instanceof FormData ? callOptions.body : undefined;
      if (hasBody && !formBody) headers.set("Content-Type", "application/json");

      let response: Response;
      try {
        response = await fetchImpl(
          buildUrl(options.baseUrl ?? defaultBaseUrl(), endpoint.path, callOptions.searchParams),
          {
            method: endpoint.method,
            credentials: "include",
            headers,
            body: formBody ?? (hasBody ? JSON.stringify(callOptions.body) : undefined),
            signal: callOptions.signal,
          },
        );
      } catch (cause) {
        if (isAbortError(cause)) throw cause;
        throw new ApiClientError({ kind: "network", offline: isOffline(), cause });
      }

      const body = await readJson(response);

      if (!response.ok) {
        const parsed = body.ok ? ApiErrorSchema.safeParse(body.value) : undefined;
        const apiError = parsed?.success ? parsed.data.error : undefined;
        const kind = kindOfStatus(response.status);
        const error = new ApiClientError({
          kind,
          status: response.status,
          code: apiError?.code,
          aiCode: body.ok ? aiCodeFromBody(body.value) : undefined,
          serverMessage: apiError?.message,
          details: apiError?.details,
          // Thân 429 mang số giây chính xác (`SyncCooldownError`); header `Retry-After` là đường dự phòng.
          retryAfterSec:
            kind === "rate_limited"
              ? ((body.ok ? retryAfterFromBody(body.value) : undefined) ??
                parseRetryAfter(response.headers.get("Retry-After"), now()))
              : undefined,
        });
        if (kind === "unauthorized") options.onUnauthorized?.(error);
        throw error;
      }

      if (!body.ok) {
        throw new ApiClientError({
          kind: "contract",
          status: response.status,
          issues: [{ path: [], message: "Phản hồi không phải JSON hợp lệ" }],
        });
      }
      const result = endpoint.response.safeParse(body.value);
      if (!result.success) {
        throw new ApiClientError({
          kind: "contract",
          status: response.status,
          issues: result.error.issues,
        });
      }
      return result.data;
    },
  };
}
