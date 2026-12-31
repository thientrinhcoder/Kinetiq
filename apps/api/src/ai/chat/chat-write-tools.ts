// Công cụ ghi. Ngoài lời dặn cho mô hình, máy chủ tự kiểm rằng chính câu của người dùng có lời nhờ (`write-intent.ts`) và
// mỗi câu hỏi chỉ ghi một lần: chữ cài trong nhật ký hay ghi nhớ không thể khiến trợ lý ghi thay họ.
import { redactGoal, type ChatTool } from "@kinetiq/agent";
import { AI_LIMITS, JournalUnitSchema, type JournalEntryInput } from "@kinetiq/contracts";
import { aiMemories } from "@kinetiq/db";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { ApiException } from "../../common/api-exception.js";
import { currentJournalDate } from "../../me/journal-prompt.js";
import { dayMonth, foldVietnamese } from "./chat-format.js";
import { journalDayData, shareableItems, type ReadToolServices } from "./chat-read-tools.js";
import { ChatToolError, dayHref, defineTool, evidenceCard, memoryText, toolDate, type ChatToolContext } from "./chat-tool.js";
import { matchesProposal, readWriteGrant, type WriteIntent } from "./write-intent.js";

const NOT_ASKED = "Người dùng chưa nhờ việc này. Đừng ghi hay xoá; hãy hỏi lại họ và nói rõ sẽ ghi hay xoá điều gì.";

export function buildWriteTools(services: ReadToolServices, ctx: ChatToolContext): ChatTool[] {
  const { session } = ctx;
  const userId = session.user.id;
  const grant = readWriteGrant(ctx.request);
  let used = false;
  const allow = (intent: WriteIntent): void => {
    if (!grant.intents.has(intent)) throw new ChatToolError(NOT_ASKED);
    if (used) throw new ChatToolError("Mỗi câu hỏi chỉ ghi hoặc xoá một lần. Hãy báo lại việc đã làm, việc khác thì hỏi người dùng.");
  };
  /** Người dùng chỉ nói "ừ": nội dung ghi phải đúng là điều trợ lý đã hỏi. */
  const assertProposed = (...contents: string[]): void => {
    const { proposal } = grant;
    if (proposal !== null && !contents.every((content) => matchesProposal(content, proposal))) throw new ChatToolError(NOT_ASKED);
  };
  /** Giữ lượt ghi trước khi chờ để hai lần gọi không cùng lọt; ghi hỏng thì trả lại để mô hình sửa đầu vào. */
  const once = async <T>(write: () => Promise<T>): Promise<T> => {
    used = true;
    try {
      return await write();
    } catch (error) {
      used = false;
      throw error;
    }
  };
  return [
    defineTool({
      name: "save_memory",
      label: "Đang ghi nhớ…",
      writes: true,
      description: `Ghi nhớ lâu dài một điều người dùng vừa nhờ nhớ, một câu tối đa ${AI_LIMITS.memoryMax} ký tự. Chỉ dùng khi họ nói rõ.`,
      schema: z.strictObject({ content: memoryText }),
      run: async ({ content }) => {
        allow("save");
        assertProposed(content);
        await once(() => services.userContext.run(session, async (tx) => {
          // Khoá theo người để hai lần ghi cùng lúc không cùng lọt qua giới hạn.
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`ai_memories:${userId}`}))`);
          const [row] = await tx.select({ total: count() }).from(aiMemories).where(eq(aiMemories.userId, userId));
          if ((row?.total ?? 0) >= AI_LIMITS.memoriesMax) {
            throw new ChatToolError(`Đã đủ ${AI_LIMITS.memoriesMax} ghi nhớ. Người dùng cần xoá bớt ở trang Trợ lý AI trước.`);
          }
          await tx.insert(aiMemories).values({ userId, content });
        }));
        return { data: { da_nho: content } };
      },
    }),
    defineTool({
      name: "delete_memory",
      label: "Đang xoá ghi nhớ…",
      writes: true,
      description: "Xoá một ghi nhớ theo id trong danh sách ghi nhớ. Chỉ dùng khi người dùng bảo quên hay xoá.",
      schema: z.strictObject({ id: z.uuid() }),
      run: async ({ id }) => {
        allow("forget");
        const content = await once(() =>
          services.userContext.run(session, async (tx) => {
            const [row] = await tx
              .delete(aiMemories)
              .where(and(eq(aiMemories.id, id), eq(aiMemories.userId, userId)))
              .returning({ content: aiMemories.content });
            if (!row) throw new ChatToolError("Không tìm thấy ghi nhớ này.");
            // Ném trong giao dịch: xoá nhầm dòng khác điều đã hỏi thì hoàn lại.
            assertProposed(row.content);
            return row.content;
          }),
        );
        return { data: { da_quen: redactGoal(content) } };
      },
    }),
    defineTool({
      name: "log_journal",
      label: "Đang ghi nhật ký…",
      writes: true,
      description:
        "Ghi thêm hoặc sửa mục trong nhật ký của một ngày; các mục khác của ngày giữ nguyên. `item` là tên mục đúng như get_journal trả. " +
        "Mục kiểu check không cần giá trị; dose, quantity dùng amount và unit; scale dùng value 1–5; note dùng text. Chỉ dùng khi người dùng bảo ghi.",
      schema: z.strictObject({
        date: toolDate.optional(),
        entries: z
          .array(
            z.strictObject({
              item: z.string().trim().min(1).max(60),
              amount: z.number().positive().optional(),
              unit: JournalUnitSchema.optional(),
              value: z.number().int().min(1).max(5).optional(),
              text: z.string().trim().min(1).max(500).optional(),
            }),
          )
          .min(1)
          .max(20),
      }),
      run: async ({ date, entries }) => {
        allow("journal");
        const day = date ?? currentJournalDate(ctx.now);
        const items = await shareableItems(services, ctx);
        const byName = new Map([...items.values()].map((item) => [foldVietnamese(item.name), item]));
        const added = entries.map(({ item: name, ...values }): JournalEntryInput => {
          const item = byName.get(foldVietnamese(name));
          if (!item) throw new ChatToolError(`Có mục không nằm trong danh mục. Các mục ghi được: ${[...items.values()].map((i) => i.name).join(", ")}.`);
          return { itemId: item.id, ...values };
        });
        const replaced = new Set(added.map((entry) => entry.itemId));
        if (replaced.size !== added.length) throw new ChatToolError("Mỗi mục chỉ ghi một lần.");
        assertProposed(...added.map((entry) => items.get(entry.itemId)!.name));
        try {
          const saved = await once(() => services.journalDays.merge(session, day, { entries: added }));
          const written = journalDayData({ ...saved, entries: saved.entries.filter((entry) => replaced.has(entry.itemId)) }, items);
          return {
            data: { da_ghi: written },
            evidence: [
              evidenceCard(
                `Nhật ký ${dayMonth(day)}`,
                [{ label: "Vừa ghi", value: written.muc.length, unit: null, display: `${written.muc.length} mục` }],
                dayHref("/nhat-ky", day, ctx.today),
              ),
            ],
          };
        } catch (error) {
          if (error instanceof ApiException) throw new ChatToolError(journalMessage(error));
          throw error;
        }
      },
    }),
  ];
}

/** Câu tiếng Việt của API nhật ký, đã soạn sẵn cho người dùng. */
function journalMessage(error: ApiException): string {
  const body = error.getResponse() as { error: { message: string; details?: Array<{ message: string }> } };
  return body.error.details?.map((detail) => detail.message).join(" ") || body.error.message;
}
