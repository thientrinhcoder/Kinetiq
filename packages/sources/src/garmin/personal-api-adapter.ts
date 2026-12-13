// Adapter Garmin Connect Personal API.
// - Đổi key lấy token: POST <token path>, header `Authorization: ApiKey <key>`, thân phản hồi là JWT.
// - Token sống 24 giờ, không có refresh: cache trong bộ nhớ theo băm SHA-256 của key tới gần hạn.
// - Giãn cách ≥ 2 giây giữa hai lời gọi của cùng một key (kể cả lời gọi đổi token).
// - Bản thô của buổi tập (`activities-search`, `activity-detail`) bị bỏ mọi trường toạ độ, địa danh,
//   đường chạy và ảnh đính kèm trước khi trả cho code gọi: Kinetiq không lưu toạ độ ở bất kỳ bảng nào.
// - Lỗi riêng của chi tiết một buổi tập (403, 5xx, hết giờ chờ) chỉ bỏ qua buổi đó; lỗi key, 429 và nhiều
//   lỗi liên tiếp (nguồn đang sập) vẫn dừng cả lần kéo.
// - Key và token không bao giờ nằm trong message, log hay stack: lỗi chỉ mang mã và lời cố định,
//   không gắn lỗi gốc (`cause`) vì lỗi mạng có thể chứa chi tiết yêu cầu.
// Lõi adapter không đọc biến môi trường; chỉ `createGarminPersonalApiAdapterFromEnv` đọc.
import { createHash } from "node:crypto";
import type {
  ConnectionCheckOutcome,
  FetchWindow,
  FetchWindowOptions,
  HealthSource,
  RawSourcePayload,
  SourceCredentials,
  SourceErrorCode,
} from "../health-source.js";
import { RATE_LIMIT_DEFAULT_WAIT_SEC, SourceError } from "../health-source.js";
import {
  ACTIVITY_MAX_PAGES,
  ACTIVITY_PAGE_SIZE,
  activityDetailEndpoint,
  GARMIN_DEFAULT_BASE_URL,
  GARMIN_TOKEN_PATH,
  GARMIN_WINDOW_ENDPOINTS,
  SAMPLE_MAX_STEPS,
  type GarminEndpoint,
} from "./endpoints.js";
import { activitySourceId, activityStartAt, activityWindowDate } from "./normalize.js";

export const GARMIN_SOURCE = "garmin";
export const GARMIN_BASE_URL_ENV = "GARMIN_PERSONAL_API_BASE_URL";

/** Giãn cách tối thiểu giữa hai lời gọi của một key (báo cáo spike: ≥ 2 giây). */
export const GARMIN_MIN_INTERVAL_MS = 2_000;
/** Token sống 24 giờ khi không đọc được hạn trong JWT. */
const TOKEN_FALLBACK_TTL_MS = 24 * 60 * 60 * 1000;
/** Bỏ token sớm hơn hạn một chút để không gọi bằng token vừa hết hạn. */
const TOKEN_EXPIRY_MARGIN_MS = 5 * 60 * 1000;
const DEFAULT_REQUEST_TIMEOUT_MS = 60_000;
/**
 * Số lời gọi chi tiết buổi tập lỗi nguồn liên tiếp (5xx, mạng, hết giờ) coi như nguồn đang sập: ngừng kéo chi
 * tiết các buổi còn lại để không tốn mỗi buổi một lần chờ hết giờ; payload đã kéo vẫn được trả về.
 */
export const ACTIVITY_DETAIL_MAX_CONSECUTIVE_FAILURES = 3;

/** Kết quả riêng của một phần tử (4xx, JSON hỏng) khi gọi với `itemScoped`: bỏ phần tử, không phải nguồn sập. */
const ITEM_UNUSABLE = Symbol("garmin-item-unusable");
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

/**
 * Khoá toạ độ, địa danh, đường chạy và ảnh trong JSON buổi tập của Garmin (`startLatitude`, `locationName`,
 * `activityImages` có `latitude` và link ảnh có thể mang EXIF vị trí, …). Chốt sản phẩm: không lưu toạ độ,
 * không vẽ đường chạy.
 */
export const LOCATION_KEYS: ReadonlySet<string> = new Set([
  "startLatitude",
  "startLongitude",
  "endLatitude",
  "endLongitude",
  "latitude",
  "longitude",
  "locationName",
  "geoPolylineDTO",
  "polyline",
  "activityImages",
]);

/** Bản sao của `value` đã bỏ mọi khoá trong `LOCATION_KEYS` ở mọi tầng; không đổi đầu vào. */
export function stripLocationFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripLocationFields);
  if (value === null || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (!LOCATION_KEYS.has(key)) out[key] = stripLocationFields(child);
  }
  return out;
}

/** Chia `[start, end]` thành các cửa sổ liền nhau, mỗi cửa sổ không quá `maxDays` ngày. */
export function splitWindow(start: string, end: string, maxDays: number): Array<{ from: string; to: string }> {
  const out: Array<{ from: string; to: string }> = [];
  for (let from = start; from <= end; from = addDays(from, maxDays)) {
    const to = addDays(from, maxDays - 1);
    out.push({ from, to: to < end ? to : end });
  }
  return out;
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

  async fetchWindow(
    credentials: SourceCredentials,
    window: FetchWindow,
    options: FetchWindowOptions = {},
  ): Promise<RawSourcePayload[]> {
    assertWindow(window);
    const out: RawSourcePayload[] = [];
    for (const endpoint of GARMIN_WINDOW_ENDPOINTS) {
      try {
        out.push(...(await this.fetchEndpoint(credentials, endpoint, window, out, options)));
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

  /** `fetched`: payload đã kéo trước endpoint này trong cùng lần (chi tiết buổi tập đọc kết quả tìm hoạt động). */
  private async fetchEndpoint(
    credentials: SourceCredentials,
    endpoint: GarminEndpoint,
    { from, to }: FetchWindow,
    fetched: readonly RawSourcePayload[],
    options: FetchWindowOptions,
  ): Promise<RawSourcePayload[]> {
    const { key, shape } = endpoint;
    // Endpoint theo khoảng luôn trả một payload mỗi cửa sổ, kể cả rỗng (204 thành mảng rỗng): payload này
    // thay bản cũ của cùng cửa sổ, nên phần tử đã biến mất khỏi Garmin (buổi tập bị xoá, kể cả buổi cuối
    // cùng của cửa sổ) cũng biến mất khi chuẩn hoá. Endpoint theo ngày, theo mẫu và chi tiết buổi tập
    // bỏ phản hồi không có dữ liệu. Endpoint tĩnh (`heart-rate-zones`) gọi một lần cho cả lần kéo.
    switch (shape.kind) {
      case "range": {
        const windows = shape.maxDays ? splitWindow(from, to, shape.maxDays) : [{ from, to }];
        const out: RawSourcePayload[] = [];
        for (const w of windows) {
          const payload = (await this.getJson(credentials, shape.build(w.from, w.to))) ?? [];
          out.push({ endpoint: key, windowStart: w.from, windowEnd: w.to, payload });
        }
        return out;
      }
      case "sample": {
        // 204 (ví dụ chu kỳ với tài khoản không theo dõi) là không có dữ liệu, không phải lỗi.
        const out: RawSourcePayload[] = [];
        let date = to;
        for (let step = 0; step < SAMPLE_MAX_STEPS; step++) {
          const payload = await this.getJson(credentials, shape.build(date));
          if (isEmptyPayload(payload)) break;
          const covered = shape.coveredFrom ? shape.coveredFrom(payload) : null;
          const windowStart = covered !== null && covered > from && covered <= date ? covered : from;
          out.push({ endpoint: key, windowStart, windowEnd: date, payload });
          if (windowStart === from) break;
          date = addDays(windowStart, -1);
        }
        return out;
      }
      case "per-activity": {
        const known = options.knownActivityDetailIds ?? new Set<string>();
        const out: RawSourcePayload[] = [];
        const candidates: Array<{ id: string; day: string }> = [];
        for (const item of fetched.filter((p) => p.endpoint === "activities-search").flatMap((p) => p.payload as unknown[])) {
          const id = activitySourceId(item);
          const startAt = activityStartAt(item);
          if (!id || !/^\d+$/.test(id) || !startAt || known.has(id)) continue;
          candidates.push({ id, day: activityWindowDate(item, startAt) });
        }
        const skip = (activityId: string) => options.onActivityDetailSkipped?.({ activityId, errorCode: "UPSTREAM_UNAVAILABLE" });
        let consecutiveFailures = 0;
        for (const [index, { id, day }] of candidates.entries()) {
          let payload: unknown;
          try {
            // 404: buổi tập vừa bị xoá trên Garmin giữa hai lời gọi; bỏ qua, lần sau tìm hoạt động sẽ không còn nó.
            payload = await this.getJson(credentials, shape.build(id), { notFoundAsEmpty: true, itemScoped: true });
          } catch (err) {
            // Lỗi key và 429 dừng cả lần kéo như mọi endpoint khác. Lỗi nguồn (5xx, mạng, hết giờ) của buổi này:
            // bỏ qua, không có bản thô nên lần sau kéo lại; đủ số lần liên tiếp thì nguồn đang sập, ngừng kéo
            // chi tiết các buổi còn lại nhưng vẫn trả mọi payload đã kéo của lần này.
            if (!(err instanceof SourceError) || err.code !== "UPSTREAM_UNAVAILABLE") throw err;
            skip(id);
            consecutiveFailures += 1;
            if (consecutiveFailures >= ACTIVITY_DETAIL_MAX_CONSECUTIVE_FAILURES) {
              const remaining = candidates.slice(index + 1);
              for (const rest of remaining) skip(rest.id);
              console.warn(
                `[garmin] chi tiết buổi tập: ${consecutiveFailures} lỗi liên tiếp, ngừng kéo chi tiết ${remaining.length} buổi còn lại của lần này`,
              );
              break;
            }
            continue;
          }
          if (payload === ITEM_UNUSABLE) {
            // Garmin trả lời nhưng buổi này không dùng được (4xx như 403 buổi riêng tư, JSON hỏng): lỗi riêng
            // của buổi, không phải nguồn sập nên không tính vào số lỗi liên tiếp.
            skip(id);
            consecutiveFailures = 0;
            continue;
          }
          consecutiveFailures = 0;
          if (isEmptyPayload(payload)) continue;
          out.push({ endpoint: activityDetailEndpoint(id), windowStart: day, windowEnd: day, payload: stripLocationFields(payload) });
        }
        return out;
      }
      case "per-day": {
        const out: RawSourcePayload[] = [];
        for (const day of datesBetween(from, to)) {
          const payload = await this.getJson(credentials, shape.build(day));
          if (!isEmptyPayload(payload)) out.push({ endpoint: key, windowStart: day, windowEnd: day, payload });
        }
        return out;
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
        return [{ endpoint: key, windowStart: from, windowEnd: to, payload: stripLocationFields(items) }];
      }
    }
  }

  /**
   * GET một endpoint dữ liệu. 401 thì đổi token mới một lần rồi gọi lại. `notFoundAsEmpty`: 404 là không có
   * dữ liệu (trả null) thay vì lỗi nguồn.
   */
  private async getJson(
    credentials: SourceCredentials,
    path: string,
    { notFoundAsEmpty = false, itemScoped = false }: { notFoundAsEmpty?: boolean; itemScoped?: boolean } = {},
  ): Promise<unknown> {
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
      if (notFoundAsEmpty && res.status === 404) return null;
      // `itemScoped`: 4xx còn lại (trừ 429) và JSON hỏng là lỗi riêng của phần tử, trả `ITEM_UNUSABLE`.
      if (itemScoped && res.status >= 400 && res.status < 500 && res.status !== 429) return ITEM_UNUSABLE;
      this.throwForStatus(res);
      if (res.status === 204 || res.text.trim() === "") return null;
      try {
        return JSON.parse(res.text) as unknown;
      } catch {
        if (itemScoped) return ITEM_UNUSABLE;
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
