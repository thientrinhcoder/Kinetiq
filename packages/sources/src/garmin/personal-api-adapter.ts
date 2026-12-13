// Adapter Garmin Connect Personal API.
// - Đổi key lấy token: POST <token path>, header `Authorization: ApiKey <key>`, thân phản hồi là JWT.
// - Token sống 24 giờ, không có refresh: cache trong bộ nhớ theo băm SHA-256 của key tới gần hạn.
// - Giãn cách ≥ 2 giây giữa hai lời gọi của cùng một key (kể cả lời gọi đổi token).
// - Key và token không bao giờ nằm trong message, log hay stack: lỗi chỉ mang mã và lời cố định,
//   không gắn lỗi gốc (`cause`) vì lỗi mạng có thể chứa chi tiết yêu cầu.
// Lõi adapter không đọc biến môi trường; chỉ `createGarminPersonalApiAdapterFromEnv` đọc.
import { createHash } from "node:crypto";
import type {
  ConnectionCheckOutcome,
  FetchWindow,
  HealthSource,
  RawSourcePayload,
  SourceCredentials,
  SourceErrorCode,
} from "../health-source.js";
import { RATE_LIMIT_DEFAULT_WAIT_SEC, SourceError } from "../health-source.js";
import {
  ACTIVITY_MAX_PAGES,
  ACTIVITY_PAGE_SIZE,
  GARMIN_DEFAULT_BASE_URL,
  GARMIN_TOKEN_PATH,
  GARMIN_WINDOW_ENDPOINTS,
  type GarminEndpoint,
} from "./endpoints.js";

export const GARMIN_SOURCE = "garmin";
export const GARMIN_BASE_URL_ENV = "GARMIN_PERSONAL_API_BASE_URL";

/** Giãn cách tối thiểu giữa hai lời gọi của một key (báo cáo spike: ≥ 2 giây). */
export const GARMIN_MIN_INTERVAL_MS = 2_000;
/** Token sống 24 giờ khi không đọc được hạn trong JWT. */
const TOKEN_FALLBACK_TTL_MS = 24 * 60 * 60 * 1000;
/** Bỏ token sớm hơn hạn một chút để không gọi bằng token vừa hết hạn. */
const TOKEN_EXPIRY_MARGIN_MS = 5 * 60 * 1000;
const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;
/** Khoảng ngày tối đa một lần `fetchWindow` (endpoint khoảng của Garmin nhận tới 30 ngày). */
export const GARMIN_MAX_WINDOW_DAYS = 30;

export interface GarminPersonalApiAdapterOptions {
  /** Mặc định `https://personal.connectapi.garmin.com`; máy chủ giả lập: `http://127.0.0.1:4639`. */
  baseUrl?: string;
  minIntervalMs?: number;
  requestTimeoutMs?: number;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Nhận cảnh báo khi bỏ qua một endpoint phụ lỗi; mặc định `console.warn`. Không bao giờ mang key hay URL. */
  warn?: (message: string) => void;
}

// ---------- lời lỗi tiếng Việt ----------

const MESSAGES: Record<SourceErrorCode, (retryAfterSec?: number) => string> = {
  INVALID_KEY: () =>
    "Garmin không chấp nhận key này. Hãy mở Garmin Connect trên web (Cài đặt → Personal API Key), " +
    "chép lại toàn bộ key rồi dán lại; nếu không còn thấy key, hãy tạo key mới.",
  KEY_EXPIRED: () =>
    "Key Garmin đã hết hạn hoặc bị thu hồi nên Kinetiq tạm dừng đồng bộ. Hãy tạo key mới trên " +
    "Garmin Connect (Cài đặt → Personal API Key) rồi dán lại để đồng bộ tiếp.",
  RATE_LIMITED: (retryAfterSec) =>
    `Garmin đang giới hạn số lần gọi. Kinetiq sẽ thử lại ${formatWait(retryAfterSec)}; bạn không cần làm gì thêm.`,
  UPSTREAM_UNAVAILABLE: () =>
    "Không kết nối được tới Garmin (máy chủ Garmin lỗi hoặc mạng gián đoạn). Hãy thử lại sau vài " +
    "phút; nếu vẫn lỗi, kiểm tra Garmin Connect có đang hoạt động không.",
};

function formatWait(retryAfterSec?: number): string {
  if (retryAfterSec === undefined) return "sau ít phút";
  if (retryAfterSec < 60) return `sau khoảng ${retryAfterSec} giây`;
  return `sau khoảng ${Math.ceil(retryAfterSec / 60)} phút`;
}

const garminError = (code: SourceErrorCode, retryAfterSec?: number): SourceError =>
  new SourceError(code, MESSAGES[code](retryAfterSec), retryAfterSec);

// ---------- tiện ích ----------

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

const isValidDate = (s: string): boolean =>
  DATE_RE.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

const addDays = (isoDate: string, days: number): string =>
  new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** Giờ Việt Nam: UTC+7, không có giờ mùa hè. */
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Ngày lịch giờ Việt Nam (`YYYY-MM-DD`) của một mốc epoch ms. */
const vietnamToday = (nowMs: number): string => new Date(nowMs + VN_OFFSET_MS).toISOString().slice(0, 10);

const datesBetween = (start: string, end: string): string[] => {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
};

function assertWindow({ from, to }: FetchWindow): void {
  if (!isValidDate(from) || !isValidDate(to)) {
    throw new RangeError("Khoảng ngày phải có dạng YYYY-MM-DD.");
  }
  if (from > to) throw new RangeError("Ngày bắt đầu phải không sau ngày kết thúc.");
  if (datesBetween(from, to).length > GARMIN_MAX_WINDOW_DAYS) {
    throw new RangeError(`Mỗi lần kéo tối đa ${GARMIN_MAX_WINDOW_DAYS} ngày; hãy chia nhỏ khoảng ngày.`);
  }
}

/** Băm key để làm khoá cache và khoá giãn cách; key gốc không được giữ lại. */
const keyId = (apiKey: string): string => createHash("sha256").update(apiKey, "utf8").digest("hex");

/**
 * Ngày giờ HTTP (RFC 9110: IMF-fixdate, RFC 850, asctime) đều mở đầu bằng tên thứ. Kiểm dạng trước khi
 * `Date.parse` vì V8 nhận cả chuỗi như "-5" hay "1.5" thành một ngày năm 2001.
 */
const HTTP_DATE_RE = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,? /;

/** Đọc `Retry-After`: số giây hoặc ngày giờ HTTP. Không có hoặc sai dạng → `undefined`. */
export function parseRetryAfter(value: string | null, nowMs: number): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  if (!HTTP_DATE_RE.test(trimmed)) return undefined;
  // asctime không ghi múi giờ nhưng theo RFC là GMT; thiếu thì `Date.parse` hiểu thành giờ máy.
  const at = Date.parse(/GMT$/i.test(trimmed) ? trimmed : `${trimmed} GMT`);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, Math.ceil((at - nowMs) / 1000));
}

/** Hạn của JWT (ms); không đọc được thì `undefined`. Không ghi token ra đâu cả. */
function jwtExpiryMs(token: string): number | undefined {
  const part = token.split(".")[1];
  if (!part) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof claims.exp === "number" ? claims.exp * 1000 : undefined;
  } catch {
    return undefined;
  }
}

const isEmptyPayload = (v: unknown): boolean =>
  v === null ||
  v === undefined ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0);

/** Xếp hàng các lời gọi của cùng một key, cách nhau ít nhất `minIntervalMs`. */
class KeyPacer {
  private readonly tails = new Map<string, Promise<unknown>>();
  private readonly lastCallAt = new Map<string, number>();

  constructor(
    private readonly minIntervalMs: number,
    private readonly now: () => number,
    private readonly sleep: (ms: number) => Promise<void>,
  ) {}

  run<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(id) ?? Promise.resolve();
    const next = previous
      .catch(() => undefined)
      .then(async () => {
        const wait = (this.lastCallAt.get(id) ?? -Infinity) + this.minIntervalMs - this.now();
        if (wait > 0) await this.sleep(wait);
        try {
          return await fn();
        } finally {
          this.lastCallAt.set(id, this.now());
        }
      });
    this.tails.set(id, next);
    // Dọn khi hàng đợi của key rỗng; giữ `lastCallAt` để lần gọi sau vẫn giãn cách.
    void next
      .catch(() => undefined)
      .then(() => {
        if (this.tails.get(id) === next) this.tails.delete(id);
      });
    return next;
  }
}

interface CachedToken {
  token: string;
  expiresAtMs: number;
}

/** Trạng thái phản hồi đã đọc xong thân. */
interface GarminResponse {
  status: number;
  headers: Headers;
  text: string;
}

// ---------- adapter ----------

export class GarminPersonalApiAdapter implements HealthSource {
  readonly source = GARMIN_SOURCE;

  private readonly baseUrl: string;
  private readonly requestTimeoutMs: number;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly now: () => number;
  private readonly pacer: KeyPacer;
  private readonly warn: (message: string) => void;
  private readonly tokens = new Map<string, CachedToken>();

  constructor(options: GarminPersonalApiAdapterOptions = {}) {
    this.baseUrl = (options.baseUrl ?? GARMIN_DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.now = options.now ?? Date.now;
    this.warn = options.warn ?? ((message) => console.warn(message));
    this.pacer = new KeyPacer(
      options.minIntervalMs ?? GARMIN_MIN_INTERVAL_MS,
      this.now,
      options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))),
    );
  }

  async checkConnection(credentials: SourceCredentials): Promise<ConnectionCheckOutcome> {
    try {
      await this.exchangeToken(credentials);
      return { ok: true };
    } catch (err) {
      if (err instanceof SourceError) return err.toOutcome();
      throw err;
    }
  }

  async fetchWindow(credentials: SourceCredentials, window: FetchWindow): Promise<RawSourcePayload[]> {
    assertWindow(window);
    const out: RawSourcePayload[] = [];
    for (const endpoint of GARMIN_WINDOW_ENDPOINTS) {
      try {
        out.push(...(await this.fetchEndpoint(credentials, endpoint, window)));
      } catch (err) {
        // Endpoint phụ lỗi phía Garmin thì bỏ qua; lỗi khoá và giới hạn tần suất vẫn dừng cả lần kéo.
        const skippable = endpoint.optional === true && err instanceof SourceError && err.code === "UPSTREAM_UNAVAILABLE";
        if (!skippable) throw err;
        // Chỉ tên endpoint và mã lỗi: không URL, không key, để thấy endpoint hỏng kéo dài mà không lộ gì.
        this.warn(`[garmin] bỏ qua endpoint phụ "${endpoint.key}" (${err.code}); dữ liệu của nó giữ nguyên số cũ`);
      }
    }
    return out;
  }

  private async fetchEndpoint(
    credentials: SourceCredentials,
    endpoint: GarminEndpoint,
    { from, to }: FetchWindow,
  ): Promise<RawSourcePayload[]> {
    const { key, shape } = endpoint;
    // Endpoint theo khoảng luôn trả một payload, kể cả rỗng (204 thành mảng rỗng): payload này thay
    // bản cũ của cùng cửa sổ, nên phần tử đã biến mất khỏi Garmin (buổi tập bị xoá, kể cả buổi cuối
    // cùng của cửa sổ) cũng biến mất khi chuẩn hoá. Endpoint theo ngày vẫn bỏ ngày không có dữ liệu.
    // Endpoint tĩnh (`heart-rate-zones`) gọi một lần cho cả lần kéo, không theo khoảng ngày.
    switch (shape.kind) {
      case "range": {
        const payload = (await this.getJson(credentials, shape.build(from, to))) ?? [];
        return [{ endpoint: key, windowStart: from, windowEnd: to, payload }];
      }
      case "per-day": {
        const out: RawSourcePayload[] = [];
        for (const day of datesBetween(from, to)) {
          const payload = await this.getJson(credentials, shape.build(day));
          if (!isEmptyPayload(payload)) out.push({ endpoint: key, windowStart: day, windowEnd: day, payload });
        }
        return out;
      }
      case "end-day": {
        const payload = await this.getJson(credentials, shape.build(to));
        return isEmptyPayload(payload) ? [] : [{ endpoint: key, windowStart: to, windowEnd: to, payload }];
      }
      case "static": {
        // Không theo ngày: gọi đúng một lần, gắn với ngày giờ Việt Nam lúc kéo. Rỗng (204, `[]`) thì bỏ,
        // để bản chụp hôm trước vẫn là hồ sơ hiện hành.
        const payload = await this.getJson(credentials, shape.build());
        if (isEmptyPayload(payload)) return [];
        const today = vietnamToday(this.now());
        return [{ endpoint: key, windowStart: today, windowEnd: today, payload }];
      }
      case "paged-range": {
        const items: unknown[] = [];
        for (let page = 0; page < ACTIVITY_MAX_PAGES; page++) {
          const body = await this.getJson(
            credentials,
            shape.build(from, to, page * ACTIVITY_PAGE_SIZE, ACTIVITY_PAGE_SIZE),
          );
          if (!Array.isArray(body) || body.length === 0) break;
          items.push(...body);
          if (body.length < ACTIVITY_PAGE_SIZE) break;
        }
        return [{ endpoint: key, windowStart: from, windowEnd: to, payload: items }];
      }
    }
  }

  /** GET một endpoint dữ liệu. 401 thì đổi token mới một lần rồi gọi lại. */
  private async getJson(credentials: SourceCredentials, path: string): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await this.tokenFor(credentials);
      const res = await this.send(credentials.apiKey, path, {
        method: "GET",
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        this.tokens.delete(keyId(credentials.apiKey));
        if (attempt === 0) continue;
        throw this.keyRejected(credentials);
      }
      this.throwForStatus(res);
      if (res.status === 204 || res.text.trim() === "") return null;
      try {
        return JSON.parse(res.text) as unknown;
      } catch {
        throw garminError("UPSTREAM_UNAVAILABLE");
      }
    }
    throw this.keyRejected(credentials);
  }

  private async tokenFor(credentials: SourceCredentials): Promise<string> {
    const cached = this.tokens.get(keyId(credentials.apiKey));
    if (cached && cached.expiresAtMs - TOKEN_EXPIRY_MARGIN_MS > this.now()) return cached.token;
    return this.exchangeToken(credentials);
  }

  /** Đổi key lấy token mới và cập nhật cache. */
  private async exchangeToken(credentials: SourceCredentials): Promise<string> {
    const id = keyId(credentials.apiKey);
    const res = await this.send(credentials.apiKey, GARMIN_TOKEN_PATH, {
      method: "POST",
      headers: { Accept: "*/*", Authorization: `ApiKey ${credentials.apiKey}` },
    });
    if (res.status === 401 || res.status === 403) {
      this.tokens.delete(id);
      throw this.keyRejected(credentials);
    }
    this.throwForStatus(res);
    const token = res.text.trim();
    if (token === "") throw garminError("UPSTREAM_UNAVAILABLE");
    this.tokens.set(id, { token, expiresAtMs: jwtExpiryMs(token) ?? this.now() + TOKEN_FALLBACK_TTL_MS });
    return token;
  }

  private keyRejected(credentials: SourceCredentials): SourceError {
    return garminError(credentials.previouslyActive ? "KEY_EXPIRED" : "INVALID_KEY");
  }

  /**
   * 429 → RATE_LIMITED kèm số giây chờ: `Retry-After` (giây hoặc ngày HTTP), tối thiểu 1 giây; thiếu
   * hoặc sai dạng thì `RATE_LIMIT_DEFAULT_WAIT_SEC`. Mọi mã lỗi khác (5xx, 4xx lạ) → UPSTREAM_UNAVAILABLE.
   */
  private throwForStatus(res: GarminResponse): void {
    if (res.status === 429) {
      const retryAfterSec = parseRetryAfter(res.headers.get("retry-after"), this.now()) ?? RATE_LIMIT_DEFAULT_WAIT_SEC;
      throw garminError("RATE_LIMITED", Math.max(1, retryAfterSec));
    }
    if (res.status < 200 || res.status >= 300) throw garminError("UPSTREAM_UNAVAILABLE");
  }

  /** Một lời gọi HTTP đã giãn cách theo key; lỗi mạng và hết giờ → UPSTREAM_UNAVAILABLE. */
  private send(apiKey: string, path: string, init: RequestInit): Promise<GarminResponse> {
    return this.pacer.run(keyId(apiKey), async () => {
      try {
        const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
          ...init,
          signal: AbortSignal.timeout(this.requestTimeoutMs),
        });
        return { status: res.status, headers: res.headers, text: await res.text() };
      } catch {
        // Không gắn lỗi gốc: tránh mọi chi tiết yêu cầu lọt vào log của code gọi.
        throw garminError("UPSTREAM_UNAVAILABLE");
      }
    });
  }
}

export const createGarminPersonalApiAdapter = (
  options: GarminPersonalApiAdapterOptions = {},
): GarminPersonalApiAdapter => new GarminPersonalApiAdapter(options);

/** Hàm tạo duy nhất đọc môi trường: `GARMIN_PERSONAL_API_BASE_URL` (mặc định Garmin thật). */
export function createGarminPersonalApiAdapterFromEnv(
  env: Record<string, string | undefined> = process.env,
  options: Omit<GarminPersonalApiAdapterOptions, "baseUrl"> = {},
): GarminPersonalApiAdapter {
  const baseUrl = env[GARMIN_BASE_URL_ENV]?.trim();
  return new GarminPersonalApiAdapter({ ...options, ...(baseUrl ? { baseUrl } : {}) });
}
