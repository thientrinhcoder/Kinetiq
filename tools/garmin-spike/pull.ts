// Kéo dữ liệu Garmin Connect Personal API của MỘT tài khoản và lưu nguyên bản JSON.
// Một tài khoản gom dữ liệu của mọi thiết bị đã ghép (ví dụ Fenix khi tập, Cirqa khi ngủ);
// thiết bị nào đo trường nào được tách sau, từ deviceId trong dữ liệu (xem field-matrix.ts).
//
//   pnpm spike:pull                                   # tài khoản owner, 30 ngày tới hôm nay (giờ VN)
//   pnpm spike:pull -- --account owner --days 30 --end 2026-11-13
//   pnpm spike:pull -- --probe-history                # thử độ sâu lịch sử 90/180/365/730 ngày
//   pnpm spike:pull -- --dry-run                      # chỉ in danh sách lời gọi
//
// Key đọc từ biến GARMIN_PERSONAL_API_KEY_<ACCOUNT> trong tools/garmin-spike/.env.
// Key và token không bao giờ được in ra hay ghi xuống đĩa.
// Gặp 429: dừng ngay, không thử lại (Garmin không gửi Retry-After), ghi manifest rồi thoát mã 2.

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import {
  DEFAULT_BASE_URL,
  ENDPOINTS,
  TOKEN_PATH,
  activityDetailPath,
  activityFilePath,
  activitySearchPath,
  activityWorkoutsPath,
  type EndpointSpec,
} from "./garmin-endpoints.ts";

const TIME_ZONE = "Asia/Ho_Chi_Minh";
const DATA_ROOT = path.resolve(import.meta.dirname, "../../data/spike");
const HISTORY_OFFSETS_DAYS = [90, 180, 365, 730];
const RANGE_FALLBACK_CHUNK_DAYS = 7;
const ACTIVITY_PAGE_SIZE = 50;

// ---------- ngày tháng ----------

const todayInVietnam = (): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());

const addDays = (isoDate: string, days: number): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const datesBetween = (start: string, end: string): string[] => {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
};

const chunkRange = (start: string, end: string, size: number): Array<[string, string]> => {
  const out: Array<[string, string]> = [];
  for (let s = start; s <= end; s = addDays(s, size)) {
    const e = addDays(s, size - 1);
    out.push([s, e < end ? e : end]);
  }
  return out;
};

// ---------- tham số ----------

const { values: args } = parseArgs({
  options: {
    account: { type: "string", default: "owner" },
    days: { type: "string", default: "30" },
    end: { type: "string" },
    "probe-history": { type: "boolean", default: false },
    "with-fit": { type: "boolean", default: false },
    "pace-ms": { type: "string", default: "2500" },
    "dry-run": { type: "boolean", default: false },
  },
});

const account = args.account.trim().toLowerCase();
if (!/^[a-z0-9-]+$/.test(account)) {
  console.error("Sai --account (chỉ chữ thường, số, gạch ngang; ví dụ: --account owner).");
  process.exit(1);
}
const days = Number(args.days);
const paceMs = Number(args["pace-ms"]);
const endDate = args.end ?? todayInVietnam();
if (!Number.isInteger(days) || days < 1 || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || !(paceMs >= 0)) {
  console.error("Tham số --days, --end hoặc --pace-ms không hợp lệ.");
  process.exit(1);
}
const startDate = addDays(endDate, -(days - 1));
const baseUrl = process.env.GARMIN_PERSONAL_API_BASE_URL ?? DEFAULT_BASE_URL;
const keyVar = `GARMIN_PERSONAL_API_KEY_${account.toUpperCase().replaceAll("-", "_")}`;
const apiKey = process.env[keyVar]?.trim();
const accountDir = path.join(DATA_ROOT, account);

// ---------- HTTP ----------

class RateLimited extends Error {}

interface CallResult {
  status: number;
  body: unknown; // JSON đã parse, Buffer cho tệp nhị phân, null khi rỗng
  empty: boolean;
}

let accessToken: string | null = null;
let lastCallAt = 0;
let callCount = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const logRequest = (entry: Record<string, unknown>) =>
  appendFileSync(path.join(accountDir, "_requests.jsonl"), `${JSON.stringify(entry)}\n`);

const isEmptyJson = (v: unknown): boolean =>
  v === null ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && v !== null && !Buffer.isBuffer(v) && Object.keys(v).length === 0);

async function paced<T>(fn: () => Promise<T>): Promise<T> {
  const wait = lastCallAt + paceMs - Date.now();
  if (wait > 0) await sleep(wait);
  try {
    return await fn();
  } finally {
    lastCallAt = Date.now();
    callCount += 1;
  }
}

async function obtainToken(): Promise<void> {
  const res = await paced(() =>
    fetch(`${baseUrl}${TOKEN_PATH}`, {
      method: "POST",
      headers: { Accept: "*/*", Authorization: `ApiKey ${apiKey}` },
      signal: AbortSignal.timeout(30_000),
    }),
  );
  logRequest({ at: new Date().toISOString(), endpoint: "token", path: TOKEN_PATH, status: res.status });
  if (res.status === 429) throw new RateLimited("429 khi đổi key lấy token");
  if (!res.ok) throw new Error(`Đổi key lấy token thất bại: HTTP ${res.status}. Kiểm tra key còn hạn chưa.`);
  accessToken = (await res.text()).trim();
}

async function call(endpoint: string, apiPath: string, binary = false): Promise<CallResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    const res = await paced(() =>
      fetch(`${baseUrl}${apiPath}`, {
        headers: { Accept: binary ? "*/*" : "application/json", Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(60_000),
      }),
    );
    const raw = Buffer.from(await res.arrayBuffer());
    let body: unknown = null;
    if (raw.length > 0) {
      if (binary) body = raw;
      else {
        try {
          body = JSON.parse(raw.toString("utf8"));
        } catch {
          body = { _nonJsonBody: raw.toString("utf8").slice(0, 500) };
        }
      }
    }
    const empty = isEmptyJson(body);
    logRequest({
      at: new Date().toISOString(),
      endpoint,
      path: apiPath,
      status: res.status,
      ms: Date.now() - started,
      bytes: raw.length,
      empty,
      retryAfter: res.headers.get("retry-after"),
    });
    if (res.status === 429) throw new RateLimited(`429 tại ${endpoint}`);
    if (res.status === 401 && attempt === 0) {
      await obtainToken(); // token hết hạn hoặc bị thu hồi: đổi lại một lần
      continue;
    }
    return { status: res.status, body, empty };
  }
  throw new Error("không tới được đây");
}

/** Chỉ lưu phản hồi 2xx có nội dung; thân lỗi đã nằm trong _requests.jsonl qua mã trạng thái. */
const hasData = (r: CallResult): boolean => r.status >= 200 && r.status < 300 && !r.empty;

const save = (relPath: string, body: unknown) => {
  const file = path.join(accountDir, relPath);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, Buffer.isBuffer(body) ? body : `${JSON.stringify(body, null, 2)}\n`);
};

// ---------- kéo dữ liệu ----------

interface EndpointOutcome {
  calls: number;
  ok: number;
  nonEmpty: number;
  statuses: Record<string, number>;
  note?: string;
}
const outcomes: Record<string, EndpointOutcome> = {};

const record = (key: string, r: CallResult) => {
  const o = (outcomes[key] ??= { calls: 0, ok: 0, nonEmpty: 0, statuses: {} });
  o.calls += 1;
  o.statuses[r.status] = (o.statuses[r.status] ?? 0) + 1;
  if (r.status >= 200 && r.status < 300) o.ok += 1;
  if (hasData(r)) o.nonEmpty += 1;
};

async function pullEndpoint(spec: EndpointSpec, start: string, end: string, outDir: string) {
  const { shape } = spec;
  const fetchAndSave = async (apiPath: string, label: string) => {
    const r = await call(spec.key, apiPath);
    record(spec.key, r);
    if (hasData(r)) save(`${outDir}/${spec.key}/${label}.json`, r.body);
    return r;
  };

  switch (shape.kind) {
    case "static":
      await fetchAndSave(shape.build(), "static");
      return;
    case "sample":
      await fetchAndSave(shape.build(end), end);
      return;
    case "per-day":
      for (const d of datesBetween(start, end)) await fetchAndSave(shape.build(d), d);
      return;
    case "range": {
      const r = await fetchAndSave(shape.build(start, end), `${start}_${end}`);
      // Khoảng dài bị từ chối thì chia nhỏ để biết giới hạn khoảng ngày của endpoint.
      const days = datesBetween(start, end).length;
      if (r.status >= 400 && days > RANGE_FALLBACK_CHUNK_DAYS) {
        outcomes[spec.key].note = `Khoảng ${days} ngày trả HTTP ${r.status}; đã chia ${RANGE_FALLBACK_CHUNK_DAYS} ngày/lần`;
        for (const [s, e] of chunkRange(start, end, RANGE_FALLBACK_CHUNK_DAYS)) {
          await fetchAndSave(shape.build(s, e), `${s}_${e}`);
        }
      }
      return;
    }
  }
}

async function pullActivities(start: string, end: string) {
  const ids: number[] = [];
  for (let offset = 0; ; offset += ACTIVITY_PAGE_SIZE) {
    const r = await call("activities-search", activitySearchPath(start, end, offset, ACTIVITY_PAGE_SIZE));
    record("activities-search", r);
    if (!hasData(r) || !Array.isArray(r.body)) break;
    save(`activities-search/${start}_${end}_p${offset / ACTIVITY_PAGE_SIZE}.json`, r.body);
    for (const a of r.body as Array<{ activityId?: unknown }>) {
      if (typeof a.activityId === "number" && a.activityId > 0) ids.push(a.activityId);
    }
    if (r.body.length < ACTIVITY_PAGE_SIZE) break;
  }
  for (const id of ids) {
    const detail = await call("activity-detail", activityDetailPath(id));
    record("activity-detail", detail);
    if (hasData(detail)) save(`activity-detail/${id}.json`, detail.body);

    const workouts = await call("activity-workouts", activityWorkoutsPath(id));
    record("activity-workouts", workouts);
    if (hasData(workouts)) save(`activity-workouts/${id}.json`, workouts.body);

    if (args["with-fit"]) {
      const fit = await call("activity-file", activityFilePath(id), true);
      record("activity-file", fit);
      if (hasData(fit)) save(`activity-file/${id}.zip`, fit.body);
    }
  }
}

async function probeHistory() {
  const probe: Record<string, Record<string, { status: number; nonEmpty: boolean }>> = {};
  for (const offset of HISTORY_OFFSETS_DAYS) {
    const day = addDays(endDate, -offset);
    const outDir = `history/${offset}d`;
    for (const spec of ENDPOINTS.filter((e) => e.historyProbe)) {
      const apiPath =
        spec.shape.kind === "range"
          ? spec.shape.build(addDays(day, -(RANGE_FALLBACK_CHUNK_DAYS - 1)), day)
          : spec.shape.kind === "per-day"
            ? spec.shape.build(day)
            : null;
      if (!apiPath) continue;
      const r = await call(spec.key, apiPath);
      if (hasData(r)) save(`${outDir}/${spec.key}/${day}.json`, r.body);
      (probe[`${offset}d (${day})`] ??= {})[spec.key] = { status: r.status, nonEmpty: hasData(r) };
    }
  }
  return probe;
}

// ---------- chạy ----------

function plannedCalls(): string[] {
  const list: string[] = [];
  for (const spec of ENDPOINTS) {
    const s = spec.shape;
    if (s.kind === "static") list.push(s.build());
    else if (s.kind === "sample") list.push(s.build(endDate));
    else if (s.kind === "range") list.push(s.build(startDate, endDate));
    else for (const d of datesBetween(startDate, endDate)) list.push(s.build(d));
  }
  list.push(`${activitySearchPath(startDate, endDate, 0, ACTIVITY_PAGE_SIZE)}  (+2 lời gọi mỗi hoạt động)`);
  return list;
}

async function main() {
  if (args["dry-run"]) {
    const list = plannedCalls();
    console.log(`Tài khoản ${account}, ${startDate} → ${endDate}, ${list.length} lời gọi chưa tính hoạt động:`);
    for (const p of list) console.log(`  GET ${p}`);
    console.log(`Ước tính ≥ ${Math.round((list.length * paceMs) / 60_000)} phút với giãn cách ${paceMs} ms.`);
    return;
  }
  if (!apiKey) {
    console.error(`Thiếu ${keyVar}. Sao chép .env.example thành .env trong tools/garmin-spike rồi dán key.`);
    process.exit(1);
  }

  mkdirSync(accountDir, { recursive: true });
  const manifest: Record<string, unknown> = {
    account,
    baseUrl,
    range: args["probe-history"] ? null : { start: startDate, end: endDate, days },
    mode: args["probe-history"] ? "probe-history" : "pull",
    paceMs,
    startedAt: new Date().toISOString(),
  };
  let exitCode = 0;
  try {
    await obtainToken();
    if (args["probe-history"]) {
      manifest.history = await probeHistory();
    } else {
      for (const spec of ENDPOINTS) {
        process.stdout.write(`• ${spec.key} … `);
        await pullEndpoint(spec, startDate, endDate, ".");
        const o = outcomes[spec.key];
        console.log(`${o.nonEmpty}/${o.calls} có dữ liệu ${JSON.stringify(o.statuses)}`);
      }
      process.stdout.write("• activities … ");
      await pullActivities(startDate, endDate);
      console.log(`${outcomes["activity-detail"]?.calls ?? 0} hoạt động`);
    }
  } catch (err) {
    if (err instanceof RateLimited) {
      manifest.stoppedBy429 = { message: err.message, afterCalls: callCount };
      console.error(`\nDừng vì giới hạn tần suất (${err.message}) sau ${callCount} lời gọi. Chờ vài giờ rồi chạy lại.`);
      exitCode = 2;
    } else {
      manifest.error = err instanceof Error ? err.message : String(err);
      console.error(`\nLỗi: ${manifest.error}`);
      exitCode = 1;
    }
  } finally {
    manifest.finishedAt = new Date().toISOString();
    manifest.totalCalls = callCount;
    manifest.outcomes = outcomes;
    const name = args["probe-history"] ? "_history-probe.json" : "_manifest.json";
    writeFileSync(path.join(accountDir, name), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Đã ghi ${path.relative(process.cwd(), path.join(accountDir, name))}`);
  }
  process.exit(exitCode);
}

await main();
