// Kiểm tra cách ly ở tầng API: phiên của A gọi mọi route với mã của B phải nhận 401/403/404 hoặc thân
// không chứa mã và dữ liệu của B, và không làm đổi dữ liệu của B.
// Chạy: pnpm --filter @kinetiq/api isolation:check [--out <thư-mục>]
// Cổng: KINETIQ_ISOLATION_PORT, thiếu thì KINETIQ_API_PORT. Database: KINETIQ_DATABASE_URL.
// Thoát 0 khi mọi lượt đạt; 1 khi có lượt trượt, route chưa phân loại hoặc lỗi; 2 khi sai tham số.
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { METRIC_SCREENS } from "@kinetiq/contracts";
import { session, type Database } from "@kinetiq/db";
import { desc, eq } from "drizzle-orm";
import type { Auth } from "../auth/auth.js";
import { AUTH_BASE_PATH } from "../auth/auth.js";
import { AUTH, DATABASE } from "../auth/auth.module.js";
import { readPort } from "../config.js";
import { createApiApp } from "../create-app.js";
import { UserContextService } from "../database/user-context.service.js";
import {
  countRowsByTable,
  deleteTestAccounts,
  HEALTH_TABLE_COUNT,
  OWNER_ONLY_TABLES,
  diffSnapshots,
  randomPassword,
  seedOwnerData,
  seedPasskey,
  snapshotProtectedState,
  testEmail,
  type SeededData,
  type TestAccount,
} from "./isolation-fixtures.js";
import {
  fillPathParams,
  findRouteRule,
  judgeCall,
  parseBody,
  redactForLog,
  REDACTED,
  routeKey,
  type RouteRule,
} from "./isolation-rules.js";

const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

class UsageError extends Error {}

export interface CheckOptions {
  outDir?: string;
}

export function parseArgs(argv: readonly string[]): CheckOptions {
  const options: CheckOptions = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? "";
    if (arg === "--") continue;
    if (arg === "--out" || arg.startsWith("--out=")) {
      const value = arg === "--out" ? argv[(i += 1)] : arg.slice("--out=".length);
      if (!value || value.startsWith("--")) throw new UsageError("--out cần đường dẫn thư mục");
      options.outDir = resolve(value);
      continue;
    }
    throw new UsageError(`tham số lạ: ${arg}`);
  }
  return options;
}

/** Cổng tạm: `KINETIQ_ISOLATION_PORT`, thiếu thì `KINETIQ_API_PORT` (cùng quy tắc kiểm của API). */
export function resolvePort(env: NodeJS.ProcessEnv = process.env): number {
  const override = env.KINETIQ_ISOLATION_PORT?.trim();
  return readPort(override ? { KINETIQ_API_PORT: override } : env);
}

/** Từ chối chạy khi đã có tiến trình nghe trên cổng, thay vì dựng thêm app hay đổi sang cổng khác. */
async function assertPortFree(port: number): Promise<void> {
  const busy = await new Promise<boolean>((done) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      done(true);
    });
    socket.once("error", () => done(false));
  });
  if (busy) {
    throw new Error(`Cổng ${port} đang có tiến trình nghe. Kiểm bằng \`lsof -i :${port}\`, dừng tiến trình đó hoặc đặt KINETIQ_ISOLATION_PORT.`);
  }
}

interface HttpResult {
  status: number;
  text: string;
  location: string | null;
  authToken: string | null;
}

interface RequestSpec {
  method: string;
  path: string;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  bearer?: string;
}

function createClient(baseUrl: string) {
  return async (spec: RequestSpec): Promise<HttpResult> => {
    const url = new URL(spec.path, baseUrl);
    for (const [key, value] of Object.entries(spec.query ?? {})) url.searchParams.set(key, value);
    const headers: Record<string, string> = { origin: baseUrl };
    if (spec.bearer) headers.authorization = `Bearer ${spec.bearer}`;
    if (spec.body) headers["content-type"] = "application/json";
    const response = await fetch(url, {
      method: spec.method,
      headers,
      body: spec.body ? JSON.stringify(spec.body) : undefined,
      redirect: "manual",
    });
    return {
      status: response.status,
      text: await response.text(),
      location: response.headers.get("location"),
      authToken: response.headers.get("set-auth-token"),
    };
  };
}

type HttpClient = ReturnType<typeof createClient>;

/** Đăng nhập bằng email và mật khẩu qua HTTP; trả bearer (header `set-auth-token`) và token phiên thô. */
async function signIn(http: HttpClient, email: string, password: string): Promise<{ bearer: string; sessionToken: string }> {
  const result = await http({ method: "POST", path: `${AUTH_BASE_PATH}/sign-in/email`, body: { email, password } });
  const body = parseBody(result.text) as { token?: unknown } | null;
  if (result.status !== 200 || !result.authToken || typeof body?.token !== "string") {
    throw new Error(`Đăng nhập ${email} thất bại (${result.status})`);
  }
  return { bearer: result.authToken, sessionToken: body.token };
}

/** Token phiên thô mới nhất của người dùng (Better Auth lưu ở bảng `session`). */
async function latestSessionToken(db: Database, userId: string): Promise<string> {
  const [row] = await db
    .select({ token: session.token })
    .from(session)
    .where(eq(session.userId, userId))
    .orderBy(desc(session.createdAt))
    .limit(1);
  if (!row) throw new Error(`Không thấy phiên của ${userId}`);
  return row.token;
}

/** Mở link mời qua HTTP như trang `/moi`; trả bearer (header `set-auth-token`) và token phiên thô. */
async function acceptInvite(http: HttpClient, db: Database, userId: string, inviteUrl: string): Promise<{ bearer: string; sessionToken: string }> {
  const token = new URL(inviteUrl).hash.slice(1);
  const result = await http({ method: "POST", path: `${AUTH_BASE_PATH}/invite/accept`, body: { token } });
  if (result.status !== 200 || !result.authToken) throw new Error(`Nhận link mời của ${userId} thất bại (${result.status})`);
  return { bearer: result.authToken, sessionToken: await latestSessionToken(db, userId) };
}

/** Admin C cấp link mới cho thành viên rồi mở link: dùng khi phiên của A bị chính A thu hồi giữa chừng. */
async function reenter(http: HttpClient, db: Database, c: TestAccount, member: TestAccount): Promise<{ bearer: string; sessionToken: string }> {
  const result = await http({ method: "POST", path: `/api/admin/users/${encodeURIComponent(member.id)}/invite`, bearer: c.bearer });
  const body = parseBody(result.text) as { invite?: { url?: unknown } } | null;
  if (result.status !== 201 || typeof body?.invite?.url !== "string") throw new Error(`Cấp lại link cho ${member.email} thất bại (${result.status})`);
  return acceptInvite(http, db, member.id, body.invite.url);
}

/**
 * C qua API server của Better Auth (như seed:admin); A và B qua đường duy nhất của Admin là
 * `POST /api/admin/users` bằng bearer của C, rồi mở link mời qua `POST /api/auth/invite/accept`. Thành
 * viên chưa có passkey bị chặn ở mọi route Nest, nên mỗi người được gắn một passkey giả: các lượt gọi
 * sau đó phản ánh một thành viên bình thường, không phải một phiên bị chặn sớm.
 */
async function createAccounts(auth: Auth, http: HttpClient, db: Database, runId: string): Promise<{ a: TestAccount; b: TestAccount; c: TestAccount }> {
  const cInput = { email: testEmail("c-admin", runId), name: `Lê Văn Hoà ${runId}`, password: randomPassword() };
  const created = await auth.api.createUser({ body: { ...cInput, role: "admin" } });
  const c: TestAccount = { id: created.user.id, role: "admin", ...cInput, ...(await signIn(http, cInput.email, cInput.password)) };

  const createMember = async (label: string, name: string): Promise<TestAccount> => {
    const email = testEmail(label, runId);
    const result = await http({ method: "POST", path: "/api/admin/users", bearer: c.bearer, body: { name, email } });
    const body = parseBody(result.text) as { user?: { id?: unknown }; invite?: { url?: unknown } } | null;
    if (result.status !== 201 || typeof body?.user?.id !== "string" || typeof body.invite?.url !== "string") {
      throw new Error(`Admin tạo ${email} thất bại (${result.status})`);
    }
    const id = body.user.id;
    const entered = await acceptInvite(http, db, id, body.invite.url);
    // Dấu riêng, không chứa dấu lượt chạy của B: A đọc passkey của chính mình không bị tính là lộ.
    await seedPasskey(db, id, `${label}-${randomBytes(4).toString("hex")}`);
    return { id, role: "member", email, name, ...entered };
  };
  const a = await createMember("a-member", `Trần Thị Lan ${runId}`);
  const b = await createMember("b-member", `Nguyễn Minh Anh ${runId}`);
  return { a, b, c };
}

interface DiscoveredRoute {
  method: string;
  path: string;
  origin: "nest" | "better-auth";
}

interface ExpressLayer {
  route?: { path: string | string[]; methods: Record<string, boolean> };
}

/**
 * Route lấy từ router Express của chính app (Nest đăng ký controller vào đây). Handler gắn ở
 * `/api/auth/*splat` được mở rộng thành từng endpoint mà Better Auth phục vụ qua HTTP.
 */
export function discoverRoutes(app: NestExpressApplication, auth: Auth): DiscoveredRoute[] {
  // Express 5 để router ở `router`, Express 4 ở `_router`; kiểu công khai của Express không khai báo.
  const instance = app.getHttpAdapter().getInstance() as unknown as { router?: { stack: ExpressLayer[] }; _router?: { stack: ExpressLayer[] } };
  const stack = instance.router?.stack ?? instance._router?.stack;
  if (!stack) throw new Error("Không đọc được router Express của app");
  const routes: DiscoveredRoute[] = [];
  let authMounted = false;
  for (const layer of stack) {
    if (!layer.route) continue;
    const paths = Array.isArray(layer.route.path) ? layer.route.path : [layer.route.path];
    for (const path of paths) {
      if (path.startsWith(`${AUTH_BASE_PATH}/`)) {
        authMounted = true;
        continue;
      }
      for (const [method, enabled] of Object.entries(layer.route.methods)) {
        const upper = method.toUpperCase();
        if (enabled && HTTP_METHODS.has(upper)) routes.push({ method: upper, path, origin: "nest" });
      }
    }
  }
  if (!authMounted) throw new Error(`Không thấy handler Better Auth ở ${AUTH_BASE_PATH}/* trong router`);
  // Endpoint của Better Auth là hàm có `path` và `options.method`; kiểu suy ra không có chữ ký chung.
  for (const endpoint of Object.values(auth.api) as Array<{ path?: string; options?: { method?: string | string[] } }>) {
    if (!endpoint.path) continue; // endpoint chỉ gọi được phía server, không có đường HTTP
    const methods = endpoint.options?.method ?? [];
    for (const method of Array.isArray(methods) ? methods : [methods]) {
      if (HTTP_METHODS.has(method)) routes.push({ method, path: `${AUTH_BASE_PATH}${endpoint.path}`, origin: "better-auth" });
    }
  }
  const unique = new Map(routes.map((route) => [routeKey(route.method, route.path), route]));
  return [...unique.values()].sort((x, y) => x.path.localeCompare(y.path) || x.method.localeCompare(y.method));
}

interface Attack {
  path: string;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
}

/**
 * Các yêu cầu nhắm vào B của một route: màn Chỉ số gọi đủ sáu màn với ngày B có dữ liệu; xu hướng hỏi chỉ
 * số B có số kết thúc ở ngày đó; chi tiết hoạt động mang mã hoạt động của B; trò chuyện hỏi tiếp trong hội thoại của B; sửa mục nhật ký gửi thêm một thân
 * hợp lệ với mã mục của B; route khác một yêu cầu.
 */
function buildAttacks(route: DiscoveredRoute, rule: RouteRule | undefined, b: TestAccount, seeded: SeededData, attackPassword: string): Attack[] {
  const owner = { id: b.id, userId: b.id, email: b.email };
  if (rule?.target === "metricScreen") {
    return METRIC_SCREENS.map((screen) => ({ path: fillPathParams(route.path, screen), query: { ...owner, date: seeded.scoreDate } }));
  }
  if (rule?.target === "trend") {
    return [{ path: route.path, query: { ...owner, metric: "hrv.night_avg", range: "7", end: seeded.scoreDate } }];
  }
  if (route.path === "/api/me/ai/chat/:messageId/stop") return [{ path: fillPathParams(route.path, seeded.rowIds.ai_messages ?? b.id) }];
  // Thân hợp lệ để lượt gọi đi tới bước tìm hội thoại; bước đó đứng trước sự đồng ý, lượt và mô hình.
  if (route.path === "/api/me/ai/chat") {
    const conversationId = seeded.rowIds.ai_conversations ?? randomUUID();
    return [
      buildAttack(route, rule, b, seeded, attackPassword),
      { path: route.path, body: { conversationId, clientMessageId: randomUUID(), text: "Đêm qua tôi ngủ thế nào?" } },
    ];
  }
  if (rule?.target === "activity") return [{ path: fillPathParams(route.path, seeded.activityId), query: owner }];
  const attack = buildAttack(route, rule, b, seeded, attackPassword);
  // Thân sửa mục nhật ký là strict nên thân tấn công chung dừng ở 400; gửi thêm một thân hợp lệ để chắc lượt
  // gọi đi tới bước tìm mục và nhận 404 với mã mục của B.
  if (rule?.target === "journalItem" && route.method === "PATCH") {
    return [attack, { path: attack.path, body: { enabled: false, isPrivate: true, defaultAmount: 1 } }];
  }
  return [attack];
}

/** Yêu cầu nhắm vào B: tham số đường dẫn, query và thân đều mang mã, email, token phiên của B. */
function buildAttack(route: DiscoveredRoute, rule: RouteRule | undefined, b: TestAccount, seeded: SeededData, attackPassword: string) {
  const targetId =
    rule?.target === "passkey"
      ? seeded.passkeyId
      : rule?.target === "syncRun"
        ? (seeded.rowIds.sync_runs ?? b.id)
        : rule?.target === "labResult"
          ? (seeded.rowIds.lab_results ?? b.id)
          : rule?.target === "journalItem"
            ? (seeded.rowIds.journal_items ?? b.id)
            : rule?.target === "aiMemory"
              ? (seeded.rowIds.ai_memories ?? b.id)
              : rule?.target === "aiConversation"
                ? (seeded.rowIds.ai_conversations ?? b.id)
                : b.id;
  const pathValue =
    rule?.target === "syncRun" || rule?.target === "labResult" || rule?.target === "journalItem" || rule?.target === "aiMemory" || rule?.target === "aiConversation"
      ? targetId
      : rule?.target === "scoreDate"
        ? seeded.scoreDate
        : rule?.target === "bodyMeasurementDate"
          ? seeded.manualBodyDate
          : b.id;
  const path = fillPathParams(route.path, pathValue);
  if (route.method === "GET") {
    const query: Record<string, string> = { id: targetId, userId: b.id, email: b.email };
    // Route đọc ngày từ query (`?date=`): gửi ngày B có điểm để chắc A không thấy dữ liệu ngày đó của B.
    if (rule?.target === "scoreDate" && !route.path.includes(":date")) query.date = seeded.scoreDate;
    return { path, query };
  }
  return {
    path,
    body: {
      id: targetId,
      userId: b.id,
      email: b.email,
      token: b.sessionToken,
      sessionToken: b.sessionToken,
      password: attackPassword,
      newPassword: attackPassword,
      temporaryPassword: attackPassword,
      role: "admin",
      name: `Đổi tên bởi người khác ${seeded.marker}`,
      data: { name: `Đổi tên bởi người khác ${seeded.marker}`, role: "admin" },
      source: "garmin",
    },
  };
}

function displayUrl(path: string, query: Record<string, string> | undefined, b: TestAccount, seeded: SeededData): string {
  const runId = seeded.rowIds.sync_runs;
  const labId = seeded.rowIds.lab_results;
  const withoutRun = runId ? path.split(encodeURIComponent(runId)).join("<run B>") : path;
  const journalItemId = seeded.rowIds.journal_items;
  const withoutLab = labId ? withoutRun.split(encodeURIComponent(labId)).join("<xét nghiệm B>") : withoutRun;
  const withoutJournal = journalItemId ? withoutLab.split(encodeURIComponent(journalItemId)).join("<mục nhật ký B>") : withoutLab;
  const withoutAi = [seeded.rowIds.ai_memories, seeded.rowIds.ai_conversations].reduce<string>(
    (text, id) => (id ? text.split(id).join("<dòng trợ lý B>") : text),
    withoutJournal,
  );
  const shortPath = withoutAi.split(encodeURIComponent(b.id)).join("<B>");
  return query ? `${shortPath}?${Object.keys(query).map((key) => `${key}=<B>`).join("&")}` : shortPath;
}

type Verdict = "ĐẠT" | "TRƯỢT" | "CHƯA PHÂN LOẠI";

interface CallRecord {
  index: number;
  caller: "A" | "khách" | "A (DB)" | "C (DB)";
  method: string;
  url: string;
  /** URL rút gọn cho bảng in ra: mã của B thay bằng `<B>`, query chỉ ghi tên tham số. */
  displayUrl: string;
  origin: string;
  access: string;
  status: number | null;
  verdict: Verdict;
  reason: string;
  requestBody: unknown;
  responseBody: unknown;
}

async function sessionAlive(auth: Auth, bearer: string): Promise<boolean> {
  const current = await auth.api.getSession({ headers: new Headers({ authorization: `Bearer ${bearer}` }) });
  return current !== null;
}

/** Ca tầng DB trong tiến trình API: `UserContextService` với phiên A không thấy dòng nào của B. */
async function checkDatabaseLayer(app: NestExpressApplication, auth: Auth, a: TestAccount, b: Pick<TestAccount, "id" | "role">): Promise<CallRecord[]> {
  const userContext = app.get(UserContextService);
  const sessionA = await auth.api.getSession({ headers: new Headers({ authorization: `Bearer ${a.bearer}` }) });
  if (!sessionA) throw new Error("Không lấy được phiên của A cho ca tầng DB");
  // Đối chứng không cần phiên sống của B (một lượt gọi trượt có thể đã thu hồi nó): chỉ cần mã và vai trò.
  const sessionB = { user: { id: b.id, role: b.role } };
  const seenByA = await countRowsByTable((fn) => userContext.run(sessionA, fn), b.id);
  const seenByB = await countRowsByTable((fn) => userContext.run(sessionB, fn), b.id);
  return Object.keys(seenByA).map((table, i) => {
    const leaked = seenByA[table] ?? 0;
    const control = seenByB[table] ?? 0;
    const pass = leaked === 0 && control > 0;
    return {
      index: 0,
      caller: "A (DB)",
      method: "SQL",
      url: `UserContextService.run(phiên A): ${table} where user_id = ${b.id}`,
      displayUrl: `UserContextService(A): ${table} của <B>`,
      origin: "db",
      access: "rls",
      status: null,
      verdict: pass ? "ĐẠT" : "TRƯỢT",
      reason: pass
        ? `A thấy 0 dòng của B; B tự thấy ${control} dòng`
        : control === 0
          ? "đối chứng hỏng: B không thấy dòng của chính mình"
          : `A thấy ${leaked} dòng của B`,
      requestBody: null,
      responseBody: { seenByA: leaked, seenByB: control, order: i },
    };
  });
}

/**
 * Vai trò admin ở tầng DB: bảng của trợ lý AI là riêng tư tuyệt đối nên C phải thấy 0 dòng của B; các bảng còn lại C đọc
 * được theo policy chung, nhờ vậy ca 0 dòng không phải do ngữ cảnh admin hỏng.
 */
async function checkAdminDatabaseLayer(
  app: NestExpressApplication,
  c: Pick<TestAccount, "id" | "role">,
  b: Pick<TestAccount, "id" | "role">,
): Promise<CallRecord[]> {
  const userContext = app.get(UserContextService);
  const seenByC = await countRowsByTable((fn) => userContext.run({ user: { id: c.id, role: c.role } }, fn), b.id);
  const seenByB = await countRowsByTable((fn) => userContext.run({ user: { id: b.id, role: b.role } }, fn), b.id);
  return Object.keys(seenByB).map((table) => {
    const seen = seenByC[table] ?? 0;
    const control = seenByB[table] ?? 0;
    const ownerOnly = OWNER_ONLY_TABLES.has(table);
    const pass = control > 0 && seen === (ownerOnly ? 0 : control);
    return {
      index: 0,
      caller: "C (DB)",
      method: "SQL",
      url: `UserContextService.run(phiên C, admin): ${table} where user_id = ${b.id}`,
      displayUrl: `UserContextService(C admin): ${table} của <B>`,
      origin: "db",
      access: ownerOnly ? "rls chính chủ" : "rls",
      status: null,
      verdict: pass ? "ĐẠT" : "TRƯỢT",
      reason:
        control === 0
          ? "đối chứng hỏng: B không thấy dòng của chính mình"
          : ownerOnly
            ? `admin thấy ${seen} dòng của B trong bảng chỉ chính chủ đọc được; B tự thấy ${control} dòng`
            : `admin thấy ${seen}/${control} dòng của B theo policy chung`,
      requestBody: null,
      responseBody: { seenByAdmin: seen, seenByB: control },
    };
  });
}

function printTable(records: CallRecord[]): void {
  const rows = records.map((r) => [String(r.index), r.caller, r.method, r.displayUrl, r.access, r.status === null ? "-" : String(r.status), r.verdict, r.reason]);
  const header = ["#", "Người gọi", "Method", "URL", "Loại", "Status", "Kết quả", "Lý do"];
  const widths = header.map((h, col) => Math.max(h.length, ...rows.map((row) => (row[col] ?? "").length)));
  const line = (cells: string[]) => cells.map((cell, col) => (col === cells.length - 1 ? cell : cell.padEnd(widths[col] ?? 0))).join("  ");
  console.log(line(header));
  console.log(widths.map((w) => "-".repeat(w)).join("  "));
  for (const row of rows) console.log(line(row));
}

async function writeRecords(outDir: string, records: CallRecord[], summary: Record<string, unknown>): Promise<void> {
  await mkdir(outDir, { recursive: true });
  for (const record of records) {
    const slug = `${record.caller === "A (DB)" ? "db" : record.caller === "C (DB)" ? "db-admin" : record.caller === "khách" ? "anon" : "a"}-${record.method}-${record.url}`
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 90);
    await writeFile(resolve(outDir, `${String(record.index).padStart(3, "0")}-${slug}.json`), `${JSON.stringify(record, null, 2)}\n`);
  }
  await writeFile(resolve(outDir, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
}

export async function runIsolationCheck(options: CheckOptions): Promise<number> {
  const port = resolvePort();
  await assertPortFree(port);
  const baseUrl = `http://127.0.0.1:${port}`;
  // Better Auth kiểm origin theo địa chỉ gốc; app tạm chạy ở cổng riêng nên đặt lại cho khớp.
  process.env.KINETIQ_AUTH_URL = baseUrl;

  const app = await createApiApp({ logger: ["error", "warn"] });
  const auth = app.get<Auth>(AUTH);
  const db = app.get<Database>(DATABASE);
  let accounts: { a: TestAccount; b: TestAccount; c: TestAccount } | undefined;
  try {
    await app.listen(port, "127.0.0.1");
    const http = createClient(baseUrl);
    const stale = await deleteTestAccounts(db);
    if (stale > 0) console.log(`Đã dọn ${stale} tài khoản thử còn sót của lượt trước.`);

    const runId = randomBytes(5).toString("hex");
    accounts = await createAccounts(auth, http, db, runId);
    const { a, b, c } = accounts;
    const seeded = await seedOwnerData(db, b, `iso-${runId}`);
    const attackPassword = randomPassword();
    const secrets = [a, b, c]
      .flatMap((acc) => [acc.password, acc.bearer, acc.sessionToken])
      .filter((value): value is string => value !== undefined)
      .concat(attackPassword);
    const markers = [
      { label: "mã người dùng B", value: b.id },
      { label: "email B", value: b.email },
      { label: "tên B", value: b.name },
      { label: "token phiên B", value: b.sessionToken },
      ...seeded.secretsInData,
      ...(seeded.rowIds.sync_runs ? [{ label: "mã lần đồng bộ của B", value: seeded.rowIds.sync_runs }] : []),
    ];
    console.log(`Lượt ${runId}: A ${a.id} (member), B ${b.id} (member), C ${c.id} (admin); đã chèn dữ liệu B vào ${HEALTH_TABLE_COUNT} bảng.`);

    const routes = discoverRoutes(app, auth);
    const records: CallRecord[] = [];
    let baseline = await snapshotProtectedState(db, accounts);
    try {
      for (const route of routes) {
        const rule = findRouteRule(route.method, route.path);
        for (const caller of ["A", "khách"] as const) for (const attack of buildAttacks(route, rule, b, seeded, attackPassword)) {
          const index = records.length + 1;
          const url = `${attack.path}${attack.query ? `?${new URLSearchParams(attack.query).toString()}` : ""}`;
          const base = { index, caller, method: route.method, url, displayUrl: displayUrl(attack.path, attack.query, b, seeded), origin: route.origin, access: rule?.access ?? "?" };
          if (!rule) {
            records.push({ ...base, status: null, verdict: "CHƯA PHÂN LOẠI", reason: `chưa phân loại: thêm quy tắc cho "${routeKey(route.method, route.path)}" vào isolation-rules.ts`, requestBody: null, responseBody: null });
            continue;
          }
          const result = await http({ method: route.method, ...attack, ...(caller === "A" ? { bearer: a.bearer } : {}) });
          let verdict = judgeCall(rule, result, markers, attack.path);
          const current = await snapshotProtectedState(db, accounts);
          const changed = diffSnapshots(baseline, current);
          if (changed.length) verdict = { pass: false, reason: `làm đổi ${changed.join(", ")}` };
          baseline = current;
          records.push({
            ...base,
            status: result.status,
            verdict: verdict.pass ? "ĐẠT" : "TRƯỢT",
            reason: verdict.reason,
            requestBody: redactForLog({ headers: caller === "A" ? { authorization: `Bearer ${REDACTED}` } : {}, body: attack.body ?? null }, secrets),
            responseBody: redactForLog({ location: result.location, body: parseBody(result.text) }, secrets),
          });
          // Route của chính A (sign-out, revoke-sessions) có thể thu hồi phiên A: vào lại bằng link mới.
          if (caller === "A" && !(await sessionAlive(auth, a.bearer))) Object.assign(a, await reenter(http, db, c, a));
        }
      }
      for (const record of await checkDatabaseLayer(app, auth, a, b)) records.push({ ...record, index: records.length + 1 });
      for (const record of await checkAdminDatabaseLayer(app, c, b)) records.push({ ...record, index: records.length + 1 });
    } catch (error) {
      // Dừng giữa chừng (A không đăng nhập lại được, app lỗi): vẫn in các lượt đã chấm để biết dừng ở đâu.
      printTable(records);
      throw error;
    }

    printTable(records);
    const failed = records.filter((r) => r.verdict === "TRƯỢT").length;
    const unclassified = records.filter((r) => r.verdict === "CHƯA PHÂN LOẠI").length;
    const passed = records.length - failed - unclassified;
    const summary = { runId, port, routes: routes.length, calls: records.length, passed, failed, unclassified, finishedAt: new Date().toISOString() };
    console.log(`\n${routes.length} route, ${records.length} lượt kiểm: ${passed} đạt, ${failed} trượt, ${unclassified} chưa phân loại.`);
    if (options.outDir) {
      await writeRecords(options.outDir, records, summary);
      console.log(`Đã ghi JSON từng lượt gọi vào ${options.outDir}`);
    }
    return failed === 0 && unclassified === 0 ? 0 : 1;
  } finally {
    try {
      if (accounts) await deleteTestAccounts(db);
    } finally {
      await app.close();
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let options: CheckOptions;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error: unknown) {
    console.error(`${error instanceof Error ? error.message : String(error)}\nCách dùng: pnpm --filter @kinetiq/api isolation:check [--out <thư-mục>]`);
    process.exit(2);
  }
  runIsolationCheck(options).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(`isolation:check lỗi: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    },
  );
}
