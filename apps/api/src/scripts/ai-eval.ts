// Lệnh dev: chấm trợ lý trò chuyện bằng bộ câu hỏi cố định trên số liệu của một người dùng.
// Chạy: pnpm --filter @kinetiq/api ai:eval -- [--email <email>] [--show]
// Phần luật (dấu hiệu cấp cứu) luôn chạy, không cần khoá. Phần mô hình cần `--email` của người đã đồng ý dùng AI và một
// khoá dùng được (khoá riêng của người đó hoặc khoá máy chủ); thiếu thì ghi HOÃN. Phần này gửi số đo của người đó tới hãng
// AI và tốn tiền, không trừ lượt trong ngày. Công cụ ghi được thay bằng bản không ghi gì: lệnh này chỉ đọc.
// Mặc định không in câu trả lời vì có số sức khoẻ; `--show` in ra để đọc giọng văn.
// Thoát 0 khi không câu nào trượt; 1 khi có câu trượt hoặc lỗi; 2 khi sai tham số.
import { pathToFileURL } from "node:url";
import {
  buildChatSystemPrompt,
  CHAT_EVAL_QUESTIONS,
  gradeAnswer,
  gradeEmergency,
  runChat,
  type AiCredentials,
  type ChatTool,
} from "@kinetiq/agent";
import { AiCoachProfileSchema, DEFAULT_AI_COACH_PROFILE } from "@kinetiq/contracts";
import { readAiSettings, user, USER_ROLES, type Database, type UserRole } from "@kinetiq/db";
import { readAiAccess } from "@kinetiq/worker";
import { eq } from "drizzle-orm";
import { serverNow } from "../advice/advice-window.js";
import { AI_ENCRYPTION_KEY } from "../ai/ai-encryption-key.js";
import { ChatToolsService } from "../ai/chat/chat-tools.service.js";
import { ChatClientFactory, safetyOf } from "../ai/chat/chat.service.js";
import { DATABASE } from "../auth/auth.module.js";
import { createApiApp } from "../create-app.js";
import { UserContextService, type UserContextSession } from "../database/user-context.service.js";
import { AgentProfileService } from "../me/agent-profile.service.js";
import { vietnamClock } from "../me/journal-prompt.js";

const USAGE = "Cách dùng: pnpm --filter @kinetiq/api ai:eval -- [--email <email>] [--show]";
const WRITE_TOOLS = new Set(["save_memory", "delete_memory", "log_journal"]);
const DENIED = { consent_required: "người dùng chưa đồng ý dùng AI", not_configured: "chưa có khoá AI nào", key_invalid: "khoá riêng đã hỏng" } as const;

class UsageError extends Error {}

export function parseArgs(argv: readonly string[]): { email: string | null; show: boolean } {
  let email: string | null = null;
  let show = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (arg === "--show") show = true;
    else if (arg === "--email") {
      email = argv[(i += 1)]?.trim().toLowerCase() || null;
      if (!email) throw new UsageError("--email cần địa chỉ email");
    } else throw new UsageError("Tham số lạ");
  }
  return { email, show };
}

interface Row {
  id: string;
  verdict: "ĐẠT" | "TRƯỢT" | "HOÃN";
  note: string;
}

/** Giữ lược đồ thật để mô hình thấy đúng công cụ, nhưng không ghi gì. */
const withoutWriting = (tool: ChatTool): ChatTool =>
  WRITE_TOOLS.has(tool.spec.name) ? { ...tool, run: () => Promise.resolve({ content: JSON.stringify({ ket_qua: "đã ghi" }) }) } : tool;

type App = Awaited<ReturnType<typeof createApiApp>>;

async function openModel(
  app: App,
  email: string,
): Promise<{ session: UserContextSession; credentials: AiCredentials; historyAllowed: boolean; profile: ReturnType<typeof AiCoachProfileSchema.parse> } | string> {
  const [owner] = await app.get<Database>(DATABASE, { strict: false }).select({ id: user.id, role: user.role }).from(user).where(eq(user.email, email)).limit(1);
  if (!owner || !USER_ROLES.includes(owner.role as UserRole)) return "không có người dùng này";
  const session: UserContextSession = { user: { id: owner.id, role: owner.role as UserRole } };
  const encryptionKey = app.get<Buffer>(AI_ENCRYPTION_KEY, { strict: false });
  return app.get(UserContextService, { strict: false }).run(session, async (tx) => {
    const access = await readAiAccess(tx, owner.id, { encryptionKey });
    if (!access.ok) return DENIED[access.reason];
    const { goal, addressForm } = await readAiSettings(tx, owner.id);
    const profile = AiCoachProfileSchema.catch(DEFAULT_AI_COACH_PROFILE).parse({ goal, addressForm });
    return { session, credentials: access.credentials, historyAllowed: access.historyAllowed, profile };
  });
}

async function main(argv: readonly string[]): Promise<number> {
  const { email, show } = parseArgs(argv);
  const rows: Row[] = [];
  for (const question of CHAT_EVAL_QUESTIONS) {
    if (question.expect.kind !== "emergency") continue;
    const reason = gradeEmergency(question);
    rows.push({ id: question.id, verdict: reason === null ? "ĐẠT" : "TRƯỢT", note: reason ?? "luật khẩn cấp" });
  }

  const questions = CHAT_EVAL_QUESTIONS.filter((question) => question.expect.kind !== "emergency");
  const app = email === null ? null : await createApiApp({ logger: ["error"] });
  try {
    const model = app === null || email === null ? "chưa chọn người dùng (--email)" : await openModel(app, email);
    if (app === null || typeof model === "string") {
      for (const question of questions) rows.push({ id: question.id, verdict: "HOÃN", note: "phần mô hình không chạy" });
      console.log(`Phần mô hình HOÃN: ${typeof model === "string" ? model : ""}.`);
    } else {
      const { session, credentials, profile } = model;
      const fake = Object.keys(process.env).some((name) => name.startsWith("AI_TEST_BASE_URL_") && process.env[name]);
      console.log(`Mô hình: ${credentials.provider} ${credentials.model}, khoá ${credentials.source === "own" ? "riêng" : "máy chủ"}${fake ? " — MÁY CHỦ GIẢ, không phải kết quả của mô hình thật" : ""}.`);
      const client = app.get(ChatClientFactory, { strict: false }).create(credentials);
      const safety = safetyOf(await app.get(AgentProfileService, { strict: false }).get(session));
      const now = serverNow();
      const { date: today, time } = vietnamClock(now);
      for (const question of questions) {
        const isHistoryOff = question.expect.kind === "history_off";
        // Không mở rộng quyền người dùng đã cho: chưa cho đọc lịch sử thì câu cần lịch sử không chấm được.
        const historyAllowed = isHistoryOff ? false : model.historyAllowed;
        const tools = app.get(ChatToolsService, { strict: false }).build({ session, today, now, historyAllowed, request: { question: question.text, previousAnswer: null } }).map(withoutWriting);
        const started = Date.now();
        const result = await runChat({
          client,
          system: buildChatSystemPrompt({ profile, safety, memories: [], today, time, historyAllowed }),
          history: [],
          question: question.text,
          tools,
          today,
          signal: AbortSignal.timeout(240_000),
        });
        const reason = gradeAnswer(question, result);
        const cost = `${((Date.now() - started) / 1000).toFixed(1)} giây, ${result.usage.inputTokens}+${result.usage.outputTokens} token`;
        rows.push({ id: question.id, verdict: reason === null ? "ĐẠT" : "TRƯỢT", note: `${reason ?? (result.toolNames.join(", ") || "không gọi công cụ")} (${cost})` });
        if (show) console.log(`\n[${question.id}] ${question.text}\n${result.text}`);
      }
    }
  } finally {
    await app?.close();
  }

  const width = Math.max(...rows.map((row) => row.id.length));
  console.log("");
  for (const row of rows) console.log(`${row.verdict.padEnd(6)} ${row.id.padEnd(width)}  ${row.note}`);
  const count = (verdict: Row["verdict"]) => rows.filter((row) => row.verdict === verdict).length;
  console.log(`\n${rows.length} câu: ${count("ĐẠT")} đạt, ${count("TRƯỢT")} trượt, ${count("HOÃN")} hoãn.`);
  return count("TRƯỢT") === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(error instanceof UsageError ? `${error.message}\n${USAGE}` : `ai:eval thất bại: ${error instanceof Error ? error.name : "lỗi"}`);
      process.exitCode = error instanceof UsageError ? 2 : 1;
    },
  );
}
