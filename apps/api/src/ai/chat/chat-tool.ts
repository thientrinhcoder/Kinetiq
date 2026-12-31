// Khung của một công cụ trợ lý: tên, lược đồ đầu vào chặt, và ngữ cảnh lấy từ phiên. Không lược đồ nào có trường chỉ
// người: mô hình không có cách nói tới dữ liệu của ai khác.
import type { ChatTool, ChatToolOutput } from "@kinetiq/agent";
import { AI_LIMITS, hasNoControlCharacters, LocalDateSchema, type AiEvidence } from "@kinetiq/contracts";
import { z } from "zod";
import type { UserContextSession } from "../../database/user-context.service.js";
import type { WriteRequest } from "./write-intent.js";

export interface ChatToolContext {
  session: UserContextSession;
  /** Hôm nay `YYYY-MM-DD` giờ Việt Nam. */
  today: string;
  now: Date;
  /** Tắt thì công cụ chỉ đọc hôm nay và đêm qua. */
  historyAllowed: boolean;
  /** Lời người dùng, căn cứ duy nhất để cho công cụ ghi chạy. */
  request: WriteRequest;
}

export const HISTORY_DENIED = "người dùng chưa cho đọc lịch sử";
export const INPUT_INVALID = "Đầu vào không hợp lệ. Hãy xem lại lược đồ của công cụ.";
export const FUTURE_DATE = "Ngày này chưa tới.";

/** Lỗi trong dự kiến, chữ gửi lại cho mô hình. Không chép giá trị mô hình gửi: chữ ở đây được phép có trong câu trả lời. */
export class ChatToolError extends Error {}

export const toolDate = z
  .string()
  .refine((value) => LocalDateSchema.safeParse(value).success, "Ngày phải có dạng YYYY-MM-DD")
  .describe("Ngày YYYY-MM-DD, giờ Việt Nam");

export interface ToolResult {
  data: unknown;
  evidence?: Array<AiEvidence | null>;
}

export function defineTool<T extends z.ZodObject>(definition: {
  name: string;
  description: string;
  label: string;
  writes?: boolean;
  schema: T;
  run: (input: z.output<T>) => Promise<ToolResult>;
}): ChatTool {
  const { $schema: _, ...inputSchema } = z.toJSONSchema(definition.schema, { io: "input" }) as Record<string, unknown>;
  return {
    spec: { name: definition.name, description: definition.description, inputSchema },
    label: definition.label,
    ...(definition.writes ? { writes: true } : {}),
    async run(input: unknown): Promise<ChatToolOutput> {
      const parsed = definition.schema.safeParse(input ?? {});
      if (!parsed.success) return { content: INPUT_INVALID, isError: true };
      try {
        const { data, evidence = [] } = await definition.run(parsed.data);
        return { content: JSON.stringify(data), evidence: evidence.filter((card) => card !== null) };
      } catch (error) {
        if (error instanceof ChatToolError) return { content: error.message, isError: true };
        throw error;
      }
    },
  };
}

/** Ngày được đọc: không ở tương lai, và chỉ hôm nay khi chưa cho đọc lịch sử. */
export function readableDate(ctx: ChatToolContext, date: string | undefined): string {
  const day = date ?? ctx.today;
  if (day > ctx.today) throw new ChatToolError(FUTURE_DATE);
  if (day < ctx.today) requireHistory(ctx);
  return day;
}

export function requireHistory(ctx: ChatToolContext): void {
  if (!ctx.historyAllowed) throw new ChatToolError(HISTORY_DENIED);
}

/** Thẻ dẫn chứng; không có số nào thì không có thẻ. */
export function evidenceCard(title: string, figures: AiEvidence["figures"], href: string | null): AiEvidence | null {
  return figures.length === 0 ? null : { title, figures: figures.slice(0, 4), href };
}

/** Đường dẫn màn theo ngày; hôm nay thì bỏ tham số như app vẫn làm. */
export const dayHref = (path: string, date: string, today: string): string => (date === today ? path : `${path}?ngay=${date}`);

export const memoryText = z.string().trim().min(1).max(AI_LIMITS.memoryMax).refine(hasNoControlCharacters);
