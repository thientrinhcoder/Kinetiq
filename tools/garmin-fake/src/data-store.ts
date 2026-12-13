// Đọc JSON spike đã lưu (data/spike/<tài khoản>) và trả lời theo endpoint và ngày.
// Bố cục thư mục do tools/garmin-spike/pull.ts ghi:
//   <endpoint>/<YYYY-MM-DD>.json                 endpoint theo ngày
//   <endpoint>/<start>_<end>[_pN].json           endpoint theo khoảng (có thể nhiều tệp)
//   <endpoint>/static.json                       endpoint tĩnh, không theo ngày (heart-rate-zones)
//   history/<N>d/<endpoint>/<YYYY-MM-DD>.json    mẫu lịch sử xa
//   activity-detail/<id>.json                    chi tiết hoạt động
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export interface StoredResponse {
  status: number;
  body?: unknown;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Ngày lịch của một phần tử trong mảng phản hồi Garmin (VO2 max đặt ngày trong `generic`/`cycling`, ngày chỉ
 * có ngủ trưa đặt ngày trong `dailyNapDTOS[0]`).
 */
function itemDate(item: unknown): string | undefined {
  if (typeof item !== "object" || item === null) return undefined;
  const o = item as Record<string, unknown>;
  for (const field of ["calendarDate", "date", "startTimeLocal", "summaryDate"]) {
    const v = o[field];
    if (typeof v === "string" && DATE_RE.test(v.slice(0, 10))) return v.slice(0, 10);
  }
  for (const nested of ["generic", "cycling"]) {
    const n = o[nested];
    if (typeof n === "object" && n !== null) {
      const v = (n as Record<string, unknown>).calendarDate;
      if (typeof v === "string" && DATE_RE.test(v.slice(0, 10))) return v.slice(0, 10);
    }
  }
  // `sleep-summaries` của ngày chỉ có ngủ trưa (không có giấc ngủ chính) không có `calendarDate` ở ngoài.
  const naps = o.dailyNapDTOS;
  if (Array.isArray(naps) && typeof naps[0] === "object" && naps[0] !== null) {
    const v = (naps[0] as Record<string, unknown>).calendarDate;
    if (typeof v === "string" && DATE_RE.test(v.slice(0, 10))) return v.slice(0, 10);
  }
  return undefined;
}

/** Khoá chống trùng khi gộp nhiều tệp của cùng endpoint. */
const itemKey = (item: unknown): string => {
  const o = item as Record<string, unknown>;
  return typeof o.activityId === "number" ? `a:${o.activityId}` : `d:${itemDate(item)}`;
};

/** Mảng phần tử trong phản hồi: chính nó nếu là mảng, hoặc thuộc tính mảng duy nhất (`data`, `hrvSummaries`). */
function splitWrapper(json: unknown): { items: unknown[]; wrap: (items: unknown[]) => unknown } | undefined {
  if (Array.isArray(json)) return { items: json, wrap: (items) => items };
  if (typeof json !== "object" || json === null) return undefined;
  const o = json as Record<string, unknown>;
  const arrayKeys = Object.keys(o).filter((k) => Array.isArray(o[k]));
  if (arrayKeys.length !== 1) return undefined;
  const key = arrayKeys[0] as string;
  return { items: o[key] as unknown[], wrap: (items) => ({ ...o, [key]: items }) };
}

export class SpikeDataStore {
  private readonly dataDir: string;
  private readonly cache = new Map<string, unknown>();

  constructor(dataDir: string) {
    if (!existsSync(dataDir) || !statSync(dataDir).isDirectory()) {
      throw new Error(`Không thấy thư mục dữ liệu ${dataDir}. Đặt GARMIN_FAKE_DATA_DIR trỏ tới data/spike/<tài khoản>.`);
    }
    this.dataDir = dataDir;
  }

  private readJson(file: string): unknown {
    if (!this.cache.has(file)) this.cache.set(file, JSON.parse(readFileSync(file, "utf8")) as unknown);
    return this.cache.get(file);
  }

  /** Thư mục của endpoint ở bản kéo chính và ở các mốc lịch sử. */
  private endpointDirs(endpoint: string): string[] {
    const dirs = [path.join(this.dataDir, endpoint)];
    const historyRoot = path.join(this.dataDir, "history");
    if (existsSync(historyRoot)) {
      for (const offset of readdirSync(historyRoot)) dirs.push(path.join(historyRoot, offset, endpoint));
    }
    return dirs.filter((d) => existsSync(d) && statSync(d).isDirectory());
  }

  /** Endpoint theo ngày: 200 với JSON đã lưu, 204 khi không có (như Garmin với ngày không đeo). */
  perDay(endpoint: string, date: string): StoredResponse {
    for (const dir of this.endpointDirs(endpoint)) {
      const file = path.join(dir, `${date}.json`);
      if (existsSync(file)) return { status: 200, body: this.readJson(file) };
    }
    return { status: 204 };
  }

  /** Endpoint tĩnh (không theo ngày): 200 với `static.json` đã lưu, 204 khi không có. */
  staticEndpoint(endpoint: string): StoredResponse {
    const file = path.join(this.dataDir, endpoint, "static.json");
    return existsSync(file) ? { status: 200, body: this.readJson(file) } : { status: 204 };
  }

  /** Mọi phần tử đã lưu của endpoint khoảng, đã gộp tệp và bỏ trùng, kèm hàm bọc lại vỏ phản hồi. */
  private rangeItems(endpoint: string): { items: unknown[]; wrap: (items: unknown[]) => unknown } {
    const seen = new Map<string, unknown>();
    let wrap: (items: unknown[]) => unknown = (items) => items;
    let wrapFound = false;
    for (const dir of this.endpointDirs(endpoint)) {
      for (const name of readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
        const split = splitWrapper(this.readJson(path.join(dir, name)));
        if (!split) continue;
        if (!wrapFound) {
          wrap = split.wrap;
          wrapFound = true;
        }
        for (const item of split.items) seen.set(itemKey(item), item);
      }
    }
    return { items: [...seen.values()], wrap };
  }

  /** Endpoint khoảng: lọc phần tử theo ngày trong [start, end]. */
  range(endpoint: string, start: string, end: string): StoredResponse {
    if (!DATE_RE.test(start) || !DATE_RE.test(end) || start > end) return { status: 400, body: {} };
    const { items, wrap } = this.rangeItems(endpoint);
    const picked = items
      .filter((item) => {
        const d = itemDate(item);
        return d !== undefined && d >= start && d <= end;
      })
      .sort((a, b) => (itemDate(a) ?? "").localeCompare(itemDate(b) ?? ""));
    return { status: 200, body: wrap(picked) };
  }

  /** Tìm hoạt động theo khoảng ngày, mới nhất trước, phân trang bằng offset/limit; `transform` đổi danh sách trước khi phân trang. */
  activities(
    start: string,
    end: string,
    offset: number,
    limit: number,
    transform: (items: readonly unknown[]) => unknown[] = (items) => [...items],
  ): StoredResponse {
    const res = this.range("activities-search", start, end);
    if (res.status !== 200 || !Array.isArray(res.body)) return res;
    // Biến đổi (chế độ overlap-activity) trước khi phân trang để mọi trang nhất quán.
    const sorted = transform(res.body).reverse();
    return { status: 200, body: sorted.slice(offset, offset + limit) };
  }

  /** Chi tiết một hoạt động theo mã. */
  activityDetail(id: string): StoredResponse {
    const file = path.join(this.dataDir, "activity-detail", `${id}.json`);
    return existsSync(file) ? { status: 200, body: this.readJson(file) } : { status: 404, body: {} };
  }
}
