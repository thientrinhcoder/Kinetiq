// Máy chủ HTTP giả lập Garmin Connect Personal API cho kiểm thử cục bộ.
// Không bao giờ in hay trả lại key, token: log và trang quản trị chỉ dùng mã key (8 ký tự đầu SHA-256).
import { createHash, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { SpikeDataStore, type StoredResponse } from "./data-store.ts";
import { withLateHeartRate, withoutActivitiesOn } from "./late-data.ts";
import { withOverlappingActivities } from "./overlap-activity.ts";
import { emptyWeightRange, isDate, menstrualSummary, weightRange } from "./synthetic.ts";
import { ModeParseError, ModeState, NORMAL_MODE, parseMode, type ModeSpec } from "./modes.ts";

export const TOKEN_PATH = "/personalapitoken-service/personal-api/personal-api-key/token";
const MAX_LOG_ENTRIES = 500;
/** Garmin từ chối `stats/stress/daily` dài hơn 7 ngày (gồm hai đầu). */
export const DAILY_STRESS_MAX_DAYS = 7;
const DAY_MS = 86_400_000;

export interface FakeServerOptions {
  dataDir: string;
  validKeys: readonly string[];
  /** Chế độ áp cho cả máy chủ lúc khởi động (cú pháp xem modes.ts). */
  initialMode?: string;
  tokenTtlSec?: number;
  /**
   * Key của tài khoản chỉ có thiết bị Cirqa (phải nằm trong `validKeys`): không có VO2 max, không có buổi
   * tập đo công suất (và chi tiết của chúng), không có cân nặng, chu kỳ trả 204.
   */
  cirqaKeys?: readonly string[];
}

/** Hồ sơ dữ liệu của một key: tài khoản mặc định (spike + dữ liệu tổng hợp) hay tài khoản chỉ có Cirqa. */
type Profile = "default" | "cirqa";

const hasPower = (item: unknown): boolean =>
  typeof item === "object" && item !== null && typeof (item as { avgPower?: unknown }).avgPower === "number";

interface IssuedToken {
  keyId: string;
  expiresAtMs: number;
}

interface LogEntry {
  at: string;
  method: string;
  path: string;
  status: number | "dropped";
  keyId: string | null;
}

/** Mã key ngắn để log và quản trị; không đảo ngược được ra key. */
export const keyIdOf = (apiKey: string): string =>
  createHash("sha256").update(apiKey, "utf8").digest("hex").slice(0, 8);

const b64url = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");

/** Token dạng JWT (không ký thật) có `exp`, để adapter đọc được hạn như với Garmin. */
const makeToken = (expiresAtMs: number): string =>
  `${b64url({ alg: "none", typ: "JWT" })}.${b64url({ exp: Math.floor(expiresAtMs / 1000), jti: randomUUID() })}.fake`;

const isLoopback = (req: IncomingMessage): boolean => {
  const addr = req.socket.remoteAddress ?? "";
  return addr === "127.0.0.1" || addr === "::1" || addr === "::ffff:127.0.0.1";
};

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

export class GarminFakeServer {
  private readonly store: SpikeDataStore;
  private readonly validKeyIds: Set<string>;
  private readonly cirqaKeyIds: Set<string>;
  private readonly tokenTtlMs: number;
  private readonly tokens = new Map<string, IssuedToken>();
  private globalMode: ModeState;
  private readonly keyModes = new Map<string, ModeState>();
  private readonly log: LogEntry[] = [];
  readonly server: Server;

  constructor(options: FakeServerOptions) {
    if (options.validKeys.length === 0) {
      throw new Error("Thiếu key hợp lệ: đặt GARMIN_FAKE_VALID_KEYS (danh sách cách nhau bởi dấu phẩy).");
    }
    this.store = new SpikeDataStore(options.dataDir);
    this.validKeyIds = new Set(options.validKeys.map(keyIdOf));
    this.cirqaKeyIds = new Set((options.cirqaKeys ?? []).map(keyIdOf));
    for (const id of this.cirqaKeyIds) {
      if (!this.validKeyIds.has(id)) throw new Error("Key Cirqa phải nằm trong GARMIN_FAKE_VALID_KEYS.");
    }
    this.tokenTtlMs = (options.tokenTtlSec ?? 24 * 60 * 60) * 1000;
    this.globalMode = new ModeState(options.initialMode ? parseMode(options.initialMode) : NORMAL_MODE);
    this.server = createServer((req, res) => {
      this.handle(req, res).catch(() => {
        if (!res.headersSent) this.json(res, 500, { message: "Lỗi máy chủ giả lập" });
        else res.destroy();
      });
    });
  }

  listen(port: number, host: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, host, () => resolve());
    });
  }

  close(): Promise<void> {
    return new Promise((resolve) => {
      this.server.close(() => resolve());
      this.server.closeAllConnections();
    });
  }

  // ---------- định tuyến ----------

  private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://fake.local");
    if (url.pathname.startsWith("/__fake/")) return this.handleAdmin(req, res, url);

    const method = req.method ?? "GET";
    if (method === "POST" && url.pathname === TOKEN_PATH) return this.handleToken(req, res, url);
    if (method === "GET") return this.handleData(req, res, url);
    this.reply(req, res, url, null, { status: 405, body: {} });
  }

  private modeFor(keyId: string | null): ModeState {
    return (keyId && this.keyModes.get(keyId)) || this.globalMode;
  }

  /** Áp chế độ lỗi; trả `true` nếu đã trả lời thay cho xử lý thường. */
  private applyMode(req: IncomingMessage, res: ServerResponse, url: URL, keyId: string | null): boolean {
    const action = this.modeFor(keyId).next();
    switch (action.kind) {
      case "pass":
        return false;
      case "expired":
        this.reply(req, res, url, keyId, { status: 401, body: { message: "Unauthorized" } });
        return true;
      case "rate-limited":
        if (action.retryAfterSec !== null) {
          const value = action.asDate
            ? new Date(Date.now() + action.retryAfterSec * 1000).toUTCString()
            : String(action.retryAfterSec);
          res.setHeader("Retry-After", value);
        }
        this.reply(req, res, url, keyId, { status: 429, body: { message: "Too Many Requests" } });
        return true;
      case "server-error":
        this.reply(req, res, url, keyId, { status: 503, body: { message: "Service Unavailable" } });
        return true;
      case "drop-connection":
        this.record(req, url, keyId, "dropped");
        req.socket.destroy();
        return true;
    }
  }

  private handleToken(req: IncomingMessage, res: ServerResponse, url: URL): void {
    const auth = req.headers.authorization ?? "";
    const apiKey = auth.startsWith("ApiKey ") ? auth.slice("ApiKey ".length).trim() : "";
    const keyId = apiKey ? keyIdOf(apiKey) : null;
    if (this.applyMode(req, res, url, keyId)) return;
    if (!keyId || !this.validKeyIds.has(keyId)) {
      this.reply(req, res, url, keyId, { status: 401, body: { message: "Invalid API key" } });
      return;
    }
    const expiresAtMs = Date.now() + this.tokenTtlMs;
    const token = makeToken(expiresAtMs);
    this.tokens.set(token, { keyId, expiresAtMs });
    this.record(req, url, keyId, 200);
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end(token);
  }

  private handleData(req: IncomingMessage, res: ServerResponse, url: URL): void {
    const auth = req.headers.authorization ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice("Bearer ".length).trim() : "";
    const issued = this.tokens.get(token);
    const keyId = issued?.keyId ?? null;
    if (this.applyMode(req, res, url, keyId)) return;
    if (!issued || issued.expiresAtMs <= Date.now()) {
      this.reply(req, res, url, keyId, { status: 401, body: { message: "Unauthorized" } });
      return;
    }
    const profile: Profile = this.cirqaKeyIds.has(issued.keyId) ? "cirqa" : "default";
    this.reply(req, res, url, keyId, this.route(url, this.modeFor(keyId).spec, profile));
  }

  /**
   * Ánh xạ đường dẫn Garmin sang dữ liệu spike, áp chế độ dữ liệu của `spec`: `overlapActivity` chèn
   * buổi trùng giờ của thiết bị thứ hai, `lateHeartRateDate` đổi nhịp tim của một ngày,
   * `dropActivityDate` bỏ buổi tập của một ngày, `detailErrorActivityId` cho chi tiết một buổi trả 500. Hồ sơ `cirqa` bỏ dữ liệu thiết bị Cirqa không đo được.
   */
  private route(url: URL, spec: ModeSpec = NORMAL_MODE, profile: Profile = "default"): StoredResponse {
    const cirqa = profile === "cirqa";
    const p = url.pathname;
    const q = (name: string): string => url.searchParams.get(name) ?? "";
    let m: RegExpMatchArray | null;

    if (p === "/usersummary-service/v2/dailysummaries") return this.store.range("daily-summaries", q("startDate"), q("endDate"));
    if (p === "/sleep-service/sleep/dailySleepSummariesByDate") return this.store.range("sleep-summaries", q("startDate"), q("endDate"));
    if (p === "/wellness-service/wellness/bodyBattery/reports/daily") return this.store.range("body-battery", q("startDate"), q("endDate"));
    if ((m = p.match(/^\/hrv-service\/hrv\/daily\/([\d-]+)\/([\d-]+)$/))) return this.store.range("hrv-summaries", m[1]!, m[2]!);
    if ((m = p.match(/^\/usersummary-service\/stats\/stress\/daily\/([\d-]+)\/([\d-]+)$/))) {
      const [start, end] = [m[1]!, m[2]!];
      if (isDate(start) && isDate(end) && (Date.parse(end) - Date.parse(start)) / DAY_MS + 1 > DAILY_STRESS_MAX_DAYS) {
        return { status: 400, body: { message: `Khoảng tối đa ${DAILY_STRESS_MAX_DAYS} ngày` } };
      }
      return this.store.range("daily-stress", start, end);
    }
    if ((m = p.match(/^\/wellness-service\/wellness\/daily\/spo2acclimation\/(\d{4}-\d{2}-\d{2})$/))) {
      return this.store.perDay("spo2-daily", m[1]!);
    }
    if ((m = p.match(/^\/metrics-service\/metrics\/maxmet\/daily\/([\d-]+)\/([\d-]+)$/))) {
      const r = this.store.range("vo2max", m[1]!, m[2]!);
      return cirqa && r.status === 200 ? { status: 200, body: [] } : r;
    }
    if ((m = p.match(/^\/fitnessage-service\/fitnessage\/v2\/(\d{4}-\d{2}-\d{2})$/))) return this.store.perDay("fitness-age", m[1]!);
    if ((m = p.match(/^\/weight-service\/weight\/range\/([\d-]+)\/([\d-]+)$/))) {
      const [start, end] = [m[1]!, m[2]!];
      if (!isDate(start) || !isDate(end) || start > end) return { status: 400, body: {} };
      return { status: 200, body: cirqa ? emptyWeightRange() : weightRange(start, end) };
    }
    if ((m = p.match(/^\/periodichealth-service\/menstrualcycle\/summary\/([\d-]+)$/))) {
      if (!isDate(m[1]!)) return { status: 400, body: {} };
      // Tài khoản không theo dõi chu kỳ: Garmin trả 204, không phải lỗi.
      return cirqa ? { status: 204 } : { status: 200, body: menstrualSummary(m[1]!) };
    }
    if (p === "/sleep-service/sleep/dailySleep") return this.store.perDay("sleep-daily", q("date"));
    if (p === "/wellness-service/wellness/dailyHeartRate") {
      const r = this.store.perDay("heart-rate-daily", q("date"));
      return spec.lateHeartRateDate !== null && spec.lateHeartRateDate === q("date") && r.status === 200
        ? { ...r, body: withLateHeartRate(r.body) }
        : r;
    }
    if ((m = p.match(/^\/hrv-service\/hrv\/(\d{4}-\d{2}-\d{2})$/))) return this.store.perDay("hrv-daily", m[1]!);
    if (p === "/activitylist-service/activities/search/activities") {
      const offset = Number(q("start") || "0");
      const limit = Number(q("limit") || "20");
      if (!Number.isInteger(offset) || !Number.isInteger(limit) || offset < 0 || limit < 1) return { status: 400, body: {} };
      const dropDate = spec.dropActivityDate;
      return this.store.activities(q("startDate"), q("endDate"), offset, limit, (items) => {
        const dropped = dropDate === null ? [...items] : withoutActivitiesOn(items, dropDate);
        const kept = cirqa ? dropped.filter((item) => !hasPower(item)) : dropped;
        return spec.overlapActivity ? withOverlappingActivities(kept) : kept;
      });
    }
    if ((m = p.match(/^\/activity-service\/activity\/(\d+)$/))) {
      if (spec.detailErrorActivityId === m[1]) return { status: 500, body: { message: "Internal Server Error" } };
      const r = this.store.activityDetail(m[1]!);
      // Buổi tập đo công suất không thuộc tài khoản Cirqa: như Garmin với mã buổi của người khác.
      const powered = r.status === 200 && typeof (r.body as { summaryDTO?: { averagePower?: unknown } }).summaryDTO?.averagePower === "number";
      return cirqa && powered ? { status: 404, body: {} } : r;
    }
    if (p === "/biometric-service/heartRateZones/v2") return this.store.staticEndpoint("heart-rate-zones");
    return { status: 404, body: { message: "Máy chủ giả lập chưa hỗ trợ endpoint này" } };
  }

  // ---------- quản trị cục bộ ----------

  private async handleAdmin(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
    if (!isLoopback(req)) return this.json(res, 403, { message: "Chỉ gọi trang quản trị từ máy cục bộ." });
    const method = req.method ?? "GET";

    if (url.pathname === "/__fake/mode" && method === "GET") return this.json(res, 200, this.describeModes());
    if (url.pathname === "/__fake/mode" && method === "POST") {
      let body: { mode?: unknown; key?: unknown };
      try {
        body = JSON.parse((await readBody(req)) || "{}") as typeof body;
      } catch {
        return this.json(res, 400, { message: "Thân yêu cầu phải là JSON." });
      }
      const mode = typeof body.mode === "string" ? body.mode : "";
      const key = typeof body.key === "string" && body.key.trim() !== "" ? body.key.trim() : null;
      try {
        this.setMode(mode, key);
      } catch (err) {
        if (err instanceof ModeParseError) return this.json(res, 400, { message: err.message });
        throw err;
      }
      return this.json(res, 200, this.describeModes());
    }
    if (url.pathname === "/__fake/requests" && method === "GET") return this.json(res, 200, this.log);
    if (url.pathname === "/__fake/requests" && method === "DELETE") {
      this.log.length = 0;
      return this.json(res, 200, { cleared: true });
    }
    return this.json(res, 404, { message: "Không có trang quản trị này." });
  }

  /**
   * Đặt chế độ. `reset` không kèm key: xoá mọi chế độ. Có key: chế độ chỉ áp cho key đó
   * (`reset` với key: bỏ chế độ riêng của key, quay về chế độ chung).
   */
  setMode(mode: string, apiKey: string | null): void {
    if (apiKey === null) {
      if (mode.trim() === "reset") {
        this.keyModes.clear();
        this.globalMode = new ModeState(NORMAL_MODE);
      } else {
        this.globalMode = new ModeState(parseMode(mode));
      }
      return;
    }
    const keyId = keyIdOf(apiKey);
    if (mode.trim() === "reset") this.keyModes.delete(keyId);
    else this.keyModes.set(keyId, new ModeState(parseMode(mode)));
  }

  private describeModes(): Record<string, unknown> {
    return {
      global: this.globalMode.describe(),
      perKey: Object.fromEntries([...this.keyModes].map(([id, s]) => [id, s.describe()])),
    };
  }

  // ---------- trả lời và log ----------

  private record(req: IncomingMessage, url: URL, keyId: string | null, status: LogEntry["status"]): void {
    this.log.push({ at: new Date().toISOString(), method: req.method ?? "GET", path: `${url.pathname}${url.search}`, status, keyId });
    if (this.log.length > MAX_LOG_ENTRIES) this.log.shift();
    console.log(`${req.method} ${url.pathname}${url.search} → ${status}${keyId ? ` [key ${keyId}]` : ""}`);
  }

  private reply(req: IncomingMessage, res: ServerResponse, url: URL, keyId: string | null, r: StoredResponse): void {
    this.record(req, url, keyId, r.status);
    if (r.status === 204 || r.body === undefined) {
      res.writeHead(r.status).end();
      return;
    }
    this.json(res, r.status, r.body);
  }

  private json(res: ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" }).end(JSON.stringify(body));
  }
}
