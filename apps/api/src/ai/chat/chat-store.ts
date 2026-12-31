// Hội thoại và tin nhắn của chính chủ phiên. Mọi hàm chạy trên `tx` ngắn của `UserContextService.run`; không hàm nào được
// gọi trong lúc chờ mô hình.
import {
  AiMessageSchema,
  type AiChatErrorCode,
  type AiConversation,
  type AiEvidence,
  type AiMessage,
  type AiMessageStatus,
} from "@kinetiq/contracts";
import { aiConversations, aiMessages, type UserTransaction } from "@kinetiq/db";
import type { ChatHistoryMessage } from "@kinetiq/agent";
import { and, asc, desc, eq, gt, ne, or, sql } from "drizzle-orm";

const TITLE_MAX = 60;
export const CONVERSATIONS_MAX = 100;
/** Đủ cho ngân sách ký tự của vòng lặp; phần cũ hơn dù sao cũng bị cắt. */
const HISTORY_MESSAGES = 40;

const conversationColumns = {
  id: aiConversations.id,
  title: aiConversations.title,
  createdAt: aiConversations.createdAt,
  updatedAt: aiConversations.updatedAt,
};
const messageColumns = {
  id: aiMessages.id,
  role: aiMessages.role,
  status: aiMessages.status,
  content: aiMessages.content,
  evidence: aiMessages.evidence,
  errorCode: aiMessages.errorCode,
  emergency: aiMessages.emergency,
  clientMessageId: aiMessages.clientMessageId,
  createdAt: aiMessages.createdAt,
};
type MessageRow = { [K in keyof typeof messageColumns]: (typeof aiMessages.$inferSelect)[K] };
type ConversationRow = { [K in keyof typeof conversationColumns]: (typeof aiConversations.$inferSelect)[K] };

const toConversation = (row: ConversationRow): AiConversation => ({
  id: row.id,
  title: row.title,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});
const toMessage = (row: MessageRow): AiMessage => AiMessageSchema.parse({ ...row, createdAt: row.createdAt.toISOString() });

/** Tên hội thoại là đầu câu hỏi đầu tiên, cắt ở khoảng trắng. */
export function conversationTitle(question: string): string {
  const line = question.replace(/\s+/g, " ").trim();
  if (line.length <= TITLE_MAX) return line;
  const cut = line.slice(0, TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return `${space > TITLE_MAX / 2 ? cut.slice(0, space) : cut}…`;
}

export async function listConversations(tx: UserTransaction, userId: string): Promise<AiConversation[]> {
  const rows = await tx
    .select(conversationColumns)
    .from(aiConversations)
    .where(eq(aiConversations.userId, userId))
    .orderBy(desc(aiConversations.updatedAt), desc(aiConversations.id))
    .limit(CONVERSATIONS_MAX);
  return rows.map(toConversation);
}

export async function readConversation(tx: UserTransaction, userId: string, id: string): Promise<AiConversation | null> {
  const [row] = await tx
    .select(conversationColumns)
    .from(aiConversations)
    .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, userId)));
  return row ? toConversation(row) : null;
}

export async function deleteConversation(tx: UserTransaction, userId: string, id: string): Promise<boolean> {
  const rows = await tx
    .delete(aiConversations)
    .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, userId)))
    .returning({ id: aiConversations.id });
  return rows.length > 0;
}

export async function listMessages(tx: UserTransaction, userId: string, conversationId: string): Promise<AiMessage[]> {
  const rows = await tx
    .select(messageColumns)
    .from(aiMessages)
    .where(and(eq(aiMessages.userId, userId), eq(aiMessages.conversationId, conversationId)))
    .orderBy(asc(aiMessages.createdAt), asc(aiMessages.id));
  return rows.map(toMessage);
}

/** Câu trả lời của trợ lý theo mã; `null` khi không có hay là của người khác. */
export async function readAnswer(tx: UserTransaction, userId: string, id: string): Promise<AiMessage | null> {
  const [row] = await tx
    .select(messageColumns)
    .from(aiMessages)
    .where(and(eq(aiMessages.id, id), eq(aiMessages.userId, userId), eq(aiMessages.role, "assistant")));
  return row ? toMessage(row) : null;
}

/**
 * Dòng `streaming` mà tiến trình này không còn chạy là di tích của lần khởi động lại: chuyển thành `failed` để app thôi
 * chờ. Đúng khi API chạy một tiến trình, như cách triển khai hiện nay.
 */
export async function failStaleAnswers(tx: UserTransaction, userId: string, runningId: string | null): Promise<void> {
  await tx
    .update(aiMessages)
    .set({ status: "failed", errorCode: "AI_UNAVAILABLE", updatedAt: new Date() })
    .where(
      and(eq(aiMessages.userId, userId), eq(aiMessages.status, "streaming"), ...(runningId === null ? [] : [ne(aiMessages.id, runningId)])),
    );
}

export interface StoredQuestion {
  id: string;
  conversationId: string;
  text: string;
  createdAt: Date;
  /** Câu trả lời hiện có của câu hỏi này; gửi lại thì thay ngay tại chỗ. */
  answer: AiMessage | null;
}

/** Câu hỏi đã lưu theo `clientMessageId` của app. */
export async function findQuestion(tx: UserTransaction, userId: string, clientMessageId: string): Promise<StoredQuestion | null> {
  const [question] = await tx
    .select({ id: aiMessages.id, conversationId: aiMessages.conversationId, text: aiMessages.content, createdAt: aiMessages.createdAt })
    .from(aiMessages)
    .where(and(eq(aiMessages.userId, userId), eq(aiMessages.clientMessageId, clientMessageId)));
  if (!question) return null;
  const [next] = await tx
    .select(messageColumns)
    .from(aiMessages)
    .where(
      and(eq(aiMessages.userId, userId), eq(aiMessages.conversationId, question.conversationId), gt(aiMessages.createdAt, question.createdAt)),
    )
    .orderBy(asc(aiMessages.createdAt), asc(aiMessages.id))
    .limit(1);
  return { ...question, answer: next?.role === "assistant" ? toMessage(next) : null };
}

export async function createConversation(tx: UserTransaction, userId: string, question: string): Promise<string> {
  const [row] = await tx.insert(aiConversations).values({ userId, title: conversationTitle(question) }).returning({ id: aiConversations.id });
  return row!.id;
}

export async function insertQuestion(
  tx: UserTransaction,
  input: { userId: string; conversationId: string; clientMessageId: string; text: string; createdAt: Date },
): Promise<string> {
  const { text, ...rest } = input;
  const [row] = await tx
    .insert(aiMessages)
    .values({ ...rest, role: "user", status: "complete", content: text })
    .returning({ id: aiMessages.id });
  return row!.id;
}

export interface AnswerPatch {
  status: AiMessageStatus;
  content: string;
  evidence: AiEvidence[];
  errorCode: AiChatErrorCode | null;
  emergency: boolean;
  provider: string | null;
  model: string | null;
}

/** Ghi câu trả lời mới, hoặc thay câu trả lời hỏng của lần gửi trước ngay tại chỗ. */
export async function putAnswer(
  tx: UserTransaction,
  input: { userId: string; conversationId: string; id: string; replace: boolean; createdAt: Date } & AnswerPatch,
): Promise<void> {
  const { id, userId, conversationId, replace, createdAt, ...patch } = input;
  const values = { ...patch, evidence: patch.evidence as unknown as Record<string, unknown>[] };
  if (replace) {
    await tx.update(aiMessages).set({ ...values, updatedAt: new Date() }).where(and(eq(aiMessages.id, id), eq(aiMessages.userId, userId)));
  } else {
    await tx.insert(aiMessages).values({ id, userId, conversationId, role: "assistant", createdAt, ...values });
  }
  await tx
    .update(aiConversations)
    .set({ updatedAt: new Date() })
    .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId)));
}

/** Lưu phần chữ đã kiểm trong lúc đang viết, để app mở lại giữa chừng thấy được. */
export async function savePartial(tx: UserTransaction, userId: string, id: string, content: string): Promise<void> {
  await tx
    .update(aiMessages)
    .set({ content, updatedAt: new Date() })
    .where(and(eq(aiMessages.id, id), eq(aiMessages.userId, userId), eq(aiMessages.status, "streaming")));
}

/** Kết thúc một câu trả lời; `null` khi hội thoại đã bị xoá giữa chừng. */
export async function finishAnswer(
  tx: UserTransaction,
  input: { userId: string; conversationId: string; id: string } & Pick<AnswerPatch, "status" | "content" | "evidence" | "errorCode">,
): Promise<AiMessage | null> {
  const { userId, conversationId, id, evidence, ...patch } = input;
  const now = new Date();
  const [row] = await tx
    .update(aiMessages)
    .set({ ...patch, evidence: evidence as unknown as Record<string, unknown>[], updatedAt: now })
    .where(and(eq(aiMessages.id, id), eq(aiMessages.userId, userId)))
    .returning(messageColumns);
  if (!row) return null;
  await tx
    .update(aiConversations)
    .set({ updatedAt: now })
    .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId)));
  return toMessage(row);
}

/** Các lượt trước câu hỏi kèm giờ viết, cũ trước; chỉ câu trả lời đã xong hoặc người dùng tự dừng. */
export async function readHistory(tx: UserTransaction, userId: string, conversationId: string, before: Date): Promise<Array<ChatHistoryMessage & { createdAt: Date }>> {
  const rows = await tx
    .select({ role: aiMessages.role, text: aiMessages.content, createdAt: aiMessages.createdAt })
    .from(aiMessages)
    .where(
      and(
        eq(aiMessages.userId, userId),
        eq(aiMessages.conversationId, conversationId),
        sql`${aiMessages.createdAt} < ${before.toISOString()}::timestamptz`,
        or(eq(aiMessages.status, "complete"), eq(aiMessages.status, "stopped")),
      ),
    )
    .orderBy(desc(aiMessages.createdAt), desc(aiMessages.id))
    .limit(HISTORY_MESSAGES);
  return rows.reverse().map((row) => ({ role: row.role === "user" ? "user" : "assistant", text: row.text, createdAt: row.createdAt }));
}
